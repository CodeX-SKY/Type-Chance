package uz.codexsky.typechance;

import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.time.*;
import java.util.concurrent.*;
import org.json.*;

// No reporting credentials, consent or usage data are part of the Drive profile.
final class Reports {
    private static final ExecutorService IO=Executors.newSingleThreadExecutor();
    final Main app;
    final SharedPreferences prefs;
    final Handler ui=new Handler(Looper.getMainLooper());
    private long start;
    private boolean visible;
    private String token;
    private long expiry;
    private volatile int generation;
    private volatile String name="";
    Reports(Main app){
        this.app=app;
        prefs=app.getSharedPreferences("reports",0);
        if(!prefs.contains("first"))prefs.edit().putString("first",day(System.currentTimeMillis())).apply();
    }
    static boolean ready(){
        return BuildConfig.REPORT_URL.matches("https://[A-Za-z0-9.-]+/[A-Za-z0-9_-]*")
            && BuildConfig.FIREBASE_KEY.matches("[A-Za-z0-9_-]{12,}");
    }
    boolean enabled(){return ready()&&prefs.getBoolean("enabled",false);}
    void consent(boolean on,String label){
        generation++;
        name=label;
        if(!on||!ready()){
            String first=prefs.getString("first","");
            prefs.edit().clear().putString("first",first).apply();
            IO.execute(()->{token=null;expiry=0;});
            ui.removeCallbacks(pulse);
            return;
        }
        prefs.edit().putBoolean("enabled",true).apply();
        if(visible)resume();
    }
    void name(String label){
        if(!enabled())return;
        name=label;
        flush();
    }
    static String day(long millis){
        return Instant.ofEpochMilli(millis).atZone(Reminders.ZONE).toLocalDate().toString();
    }
    static long midnight(long millis){
        return Instant.ofEpochMilli(millis).atZone(Reminders.ZONE).toLocalDate().atStartOfDay(Reminders.ZONE).toInstant().toEpochMilli();
    }
    private void count(){
        long now=System.currentTimeMillis(),end=SystemClock.elapsedRealtime();
        long from=now-Math.max(0,Math.min(86400000,end-start));
        start=end;
        while(from<now){
            long until=Math.min(now,midnight(from)+86400000);
            String key="use:"+day(from);
            prefs.edit().putLong(key,Math.min(86400000,prefs.getLong(key,0)+until-from))
                .putBoolean("dirty:"+day(from),true).apply();
            from=until;
        }
    }
    final Runnable pulse=new Runnable(){
        int n=0;
        public void run(){
            if(!visible||!enabled())return;
            count();
            if(++n%5==0)flush();
            ui.postDelayed(this,60000);
        }
    };
    void resume(){
        visible=true;
        if(!enabled())return;
        start=SystemClock.elapsedRealtime();
        ui.removeCallbacks(pulse);
        ui.postDelayed(pulse,60000);
        flush();
    }
    void pause(){
        if(visible&&enabled()){count();flush();}
        visible=false;
        ui.removeCallbacks(pulse);
    }
    private static JSONObject post(String url,String body,String bearer)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        try{
            c.setConnectTimeout(10000);c.setReadTimeout(18000);c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");c.setDoOutput(true);
            c.setRequestProperty("Content-Type",body.startsWith("{")?"application/json":"application/x-www-form-urlencoded");
            if(bearer!=null)c.setRequestProperty("Authorization","Bearer "+bearer);
            try(OutputStream out=c.getOutputStream()){out.write(body.getBytes("UTF-8"));}
            if(c.getResponseCode()!=200)throw new IOException();
            try(InputStream in=c.getInputStream(); ByteArrayOutputStream result=new ByteArrayOutputStream()){
                byte[] buf=new byte[2048];int n;
                while((n=in.read(buf))!=-1){
                    if(result.size()+n>2000000)throw new IOException();
                    result.write(buf,0,n);
                }
                return new JSONObject(result.toString("UTF-8"));
            }
        }finally{c.disconnect();}
    }
    private String auth(int session)throws Exception{
        if(session!=generation)throw new IOException();
        if(token!=null&&System.currentTimeMillis()<expiry)return token;
        String stored=prefs.getString("refresh",null);
        JSONObject r=stored==null?
            post("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key="+BuildConfig.FIREBASE_KEY,
                "{\"returnSecureToken\":true}",null):
            post("https://securetoken.googleapis.com/v1/token?key="+BuildConfig.FIREBASE_KEY,
                "grant_type=refresh_token&refresh_token="+URLEncoder.encode(Vault.decrypt(stored),"UTF-8"),null);
        if(session!=generation)throw new IOException();
        prefs.edit().putString("refresh",Vault.encrypt(r.getString(stored==null?"refreshToken":"refresh_token"))).commit();
        expiry=System.currentTimeMillis()+3300000;
        token=r.getString(stored==null?"idToken":"id_token");
        return token;
    }
    void flush(){
        if(!enabled())return;
        int session=generation;
        IO.execute(()->{
            if(!enabled()||session!=generation)return;
            try{
                String mail=app.cloud.email();
                String label=name;
                if(!mail.isEmpty()){
                    String cached=prefs.getString("google",null);
                    if(cached==null){
                        try{
                            DriveFiles d=new DriveFiles(Cloud.token(app,mail));
                            label=new JSONObject(d.request("GET","/drive/v3/about?fields=user(displayName)",null,null))
                                .getJSONObject("user").getString("displayName");
                            if(session==generation&&mail.equals(app.cloud.email()))
                                prefs.edit().putString("google",Vault.encrypt(label)).apply();
                        }catch(Exception ignored){}
                    }else label=Vault.decrypt(cached);
                }
                String today=day(System.currentTimeMillis());
                JSONObject usage=new JSONObject().put(today,prefs.getLong("use:"+today,0));
                for(String key:prefs.getAll().keySet())if(key.startsWith("dirty:")){
                    String k=key.substring(6);
                    usage.put(k,prefs.getLong("use:"+k,0));
                    if(usage.length()>=30)break;
                }
                JSONObject body=new JSONObject().put("action","activity").put("usage",usage)
                    .put("name",label).put("email",mail).put("first",prefs.getString("first",today));
                String bearer=auth(session);
                if(!enabled()||session!=generation||!mail.equals(app.cloud.email()))return;
                post(BuildConfig.REPORT_URL,body.toString(),bearer);
                if(session!=generation)return;
                java.util.Iterator<String> keys=usage.keys();
                while(keys.hasNext()){
                    String k=keys.next();
                    if(usage.getLong(k)!=prefs.getLong("use:"+k,0))continue;
                    SharedPreferences.Editor edit=prefs.edit().remove("dirty:"+k);
                    if(!k.equals(today))edit.remove("use:"+k);
                    edit.apply();
                }
            }catch(Exception ignored){expiry=0;} // Keep dirty totals for the next foreground session.
        });
    }
    void admin(String pin,int ticket){
        if(!ready()||!pin.matches("[0-9]{6,12}"))return;
        int session=generation;
        IO.execute(()->{
            String result;
            try{
                JSONObject r=post(BuildConfig.REPORT_URL,new JSONObject().put("action","admin")
                    .put("pin",pin).toString(),auth(session));
                result=r.getString("report");
            }catch(Exception e){result="Kirish rad etildi yoki serverga ulanib bo‘lmadi.";}
            String js="adminResult("+ticket+","+JSONObject.quote(result)+")";
            ui.post(()->{if(!app.isDestroyed()&&visible&&session==generation)app.web.evaluateJavascript(js,null);});
        });
    }
}
