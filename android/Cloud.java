package uz.codexsky.typechance;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.job.*;
import android.content.*;
import android.os.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.*;
import com.google.android.gms.tasks.Tasks;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

final class Cloud {
    static final int PICK=81, CONSENT=82, JOB=4702;
    static final String SCOPE="https://www.googleapis.com/auth/drive.appdata";
    static final ExecutorService queue=Executors.newSingleThreadExecutor();
    static final Object lock=new Object();
    final Main app;
    final SharedPreferences prefs;
    final Handler ui=new Handler(Looper.getMainLooper());
    boolean busy,foreground,closed;
    String selected;
    volatile String status="";

    Cloud(Main app){
        this.app=app;prefs=app.getSharedPreferences("vault",0);
        if(!email().isEmpty()&&!prefs.contains("owner"))prefs.edit().putString("owner",email()).apply();
    }
    String email(){return prefs.getString("driveAccount","");}
    static AuthorizationRequest request(String mail){
        return AuthorizationRequest.builder().setAccount(new Account(mail,"com.google"))
            .setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).build();
    }
    String info(){
        try{return new JSONObject().put("email",email()).put("message",status)
            .put("dirty",prefs.getBoolean("dirty",false)).put("time",prefs.getLong("synced",0)).toString();}
        catch(Exception e){return "{}";}
    }
    void report(String text){
        status=text;
        ui.post(()->{if(!closed)app.web.evaluateJavascript("window.renderCloud?.()",null);});
    }
    void connect(){
        if(busy||closed)return;
        try{
            if(email().isEmpty()){
                Intent choose=AccountManager.newChooseAccountIntent(null,null,new String[]{"com.google"},null,null,null,null);
                app.startActivityForResult(choose,PICK);
            }else authorize(email());
        }catch(Exception e){report("Google Play xizmatlarini yangilang va qayta urining.");}
    }
    void authorize(String account){
        if(account==null||account.isEmpty())return;
        selected=account;
        report("Google ruxsati tekshirilmoqda…");
        Identity.getAuthorizationClient(app).authorize(request(account))
            .addOnSuccessListener(result->{
                if(closed||!account.equals(selected))return;
                try{
                    if(result.hasResolution()){
                        app.startIntentSenderForResult(result.getPendingIntent().getIntentSender(),CONSENT,null,0,0,0);
                    }else linked(result);
                }catch(Exception e){report("Google ruxsatini ochib bo‘lmadi.");}
            }).addOnFailureListener(e->report("Google ruxsat bermadi. Internet, Google Play va OAuth sozlamalarini tekshiring."));
    }
    void result(int code,int result,Intent data){
        if(result!=Activity.RESULT_OK||data==null){report("Kirish bekor qilindi.");return;}
        if(code==PICK){authorize(data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME));return;}
        try{linked(Identity.getAuthorizationClient(app).getAuthorizationResultFromIntent(data));}
        catch(Exception e){report("Drive ruxsati berilmadi.");}
    }
    static boolean switching(String owner,String account){
        return !owner.isEmpty()&&!owner.equalsIgnoreCase(account);
    }
    void linked(AuthorizationResult result){
        if(selected==null||result.getAccessToken()==null){report("Google orqali qayta kiring.");return;}
        final String account=selected;
        final String token=result.getAccessToken();
        if(!email().isEmpty()){
            if(email().equals(account))start(token,null,null);
            return;
        }
        String owner=prefs.getString("owner","");
        boolean swap=switching(owner,account);
        String notice=swap
            ?"Avvalgi hisob yozuvlari telefonda alohida saqlanadi. Tanlangan hisobning o‘z kundaligi ochiladi."
            :"Shu telefondagi kundalik tanlangan Google hisobiga ulanadi.";
        new AlertDialog.Builder(app).setTitle("Google Drive bilan sinxronlash")
            .setMessage(account+"\n\n"+notice+" Namoz, zikr, kundalik, sozlamalar va saqlangan joylashuv Drive’dagi yopiq papka bilan sinxronlanadi. Shu hisob orqali boshqa telefonda alohida parolsiz tiklanadi.")
            .setPositiveButton("Yoqish",(d,w)->{
                synchronized(lock){
                    if(!account.equals(selected)||!email().isEmpty())return;
                    SharedPreferences.Editor edit=prefs.edit();
                    String state=prefs.getString("state",null);
                    if(swap){
                        edit.putString("profile:"+owner,state);
                        state=prefs.getString("profile:"+account,null);
                        edit.remove("profile:"+account).putString("state",state);
                    }
                    boolean ok=edit.putString("driveAccount",account).putString("owner",account)
                        .putLong("revision",prefs.getLong("revision",0)+1)
                        .remove("base").remove("synced").putBoolean("dirty",state!=null).commit();
                    if(!ok){disconnect();report("Profilni saqlab bo‘lmadi.");return;}
                }
                if(swap){
                    app.reports.consent(false,"");
                    app.recreate();
                }else {app.reports.flush();start(token,null,null);}
            }).setNegativeButton("Bekor qilish",(d,w)->report("Ulanmadi.")).show();
    }
    void disconnect(){
        synchronized(lock){
            selected=null;
            prefs.edit().remove("driveAccount").remove("dirty").remove("base").remove("synced").commit();
        }
        app.getSystemService(JobScheduler.class).cancel(JOB);
        ui.removeCallbacks(delayed);
        app.reports.prefs.edit().remove("google").apply();
        app.reports.flush();
        report("Ulanish uzildi. Drive’dagi nusxa saqlanadi.");
    }
    final Runnable delayed=()->start(null,null,null);
    final Runnable poll=new Runnable(){
        public void run(){if(!foreground||closed)return;if(!busy)start(null,null,null);ui.postDelayed(this,90000);}
    };
    void resume(){
        foreground=true;
        ui.removeCallbacks(poll);ui.postDelayed(poll,90000);
        ui.removeCallbacks(delayed);ui.postDelayed(delayed,1500);
    }
    void pause(){
        foreground=false;ui.removeCallbacks(poll);ui.removeCallbacks(delayed);
        if(!email().isEmpty()&&prefs.getBoolean("dirty",false))schedule(app);
    }
    static void schedule(Context context){
        try{
            JobScheduler jobs=context.getSystemService(JobScheduler.class);
            if(jobs.getPendingJob(JOB)==null)jobs.schedule(new JobInfo.Builder(JOB,new ComponentName(context,SyncJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(12000)
                .setBackoffCriteria(30000,JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
        }catch(Exception ignored){}
    }
    void changed(){
        if(closed||email().isEmpty())return;
        ui.removeCallbacks(delayed);
        if(foreground)ui.postDelayed(delayed,3500);
        else schedule(app);
    }
    static String token(Context c,String account)throws Exception{
        AuthorizationResult r=Tasks.await(Identity.getAuthorizationClient(c.getApplicationContext()).authorize(request(account)),30,TimeUnit.SECONDS);
        if(r.hasResolution()||r.getAccessToken()==null)throw new SecurityException();
        return r.getAccessToken();
    }
    // Only publish against a known base. An EMPTY local install always pulls first.
    static String action(List<String> heads,String base,boolean dirty){
        if(heads.size()>1)return "choose";
        if(heads.isEmpty())return base.isEmpty()?(dirty?"push":"idle"):"missing";
        if(heads.get(0).equals(base))return dirty?"push":"idle";
        return dirty?"choose":"pull";
    }
    static void ack(SharedPreferences p,String account,long rev,String id){
        synchronized(lock){
            if(!account.equals(p.getString("driveAccount","")))return;
            SharedPreferences.Editor e=p.edit().putString("base",id).putLong("synced",System.currentTimeMillis());
            if(p.getLong("revision",0)==rev)e.putBoolean("dirty",false);
            e.commit();
        }
    }
    static boolean upload(Context c,SharedPreferences p,DriveFiles drive,DriveFiles.Versions v,String mail,long rev)throws Exception{
        String raw;
        synchronized(lock){
            if(!mail.equals(p.getString("driveAccount",""))||p.getLong("revision",0)!=rev)return false;
            raw=Vault.read(c);
        }
        if(raw.isEmpty()||raw.equals("!"))throw new java.io.IOException();
        String id=drive.publish(v,Archive.get(c).publish(raw,drive,mail));
        ack(p,mail,rev,id);
        drive.prune(v);
        return true;
    }
    void start(String access,List<String> expected,String choice){
        String mail=email();
        if(closed||busy||mail.isEmpty())return;
        busy=true;report("Sinxronlanmoqda…");
        queue.execute(()->{
            try{
                if(!mail.equals(email()))return;
                DriveFiles drive=new DriveFiles(access==null?token(app,mail):access);
                DriveFiles.Versions v=drive.list();
                List<String> heads=v.heads();
                if(!mail.equals(email()))return;
                long rev=prefs.getLong("revision",0);
                String base=prefs.getString("base","");
                boolean dirty=prefs.getBoolean("dirty",false);
                String op=action(heads,base,dirty);
                if(expected!=null){
                    if(!heads.equals(expected)){report("Drive nusxasi o‘zgardi. Qayta tekshiring.");return;}
                    op=choice.equals("local")?"push":"pull";
                }
                if(op.equals("idle")){
                    ack(prefs,mail,rev,base);
                    report(heads.isEmpty()?"Birinchi yozuv kutilmoqda.":"Sinxronlandi.");
                }else if(op.equals("missing")){
                    report("Drive nusxasi topilmadi. Qayta ulashdan avval zaxira oling.");
                }else if(op.equals("choose")){
                    report("Nusxalar farq qiladi. Saqlanadigan nusxani tanlang.");
                    ui.post(()->choose(mail,rev,v,heads));
                }else if(op.equals("push")){
                    if(upload(app,prefs,drive,v,mail,rev))report("Sinxronlandi.");
                    else ui.post(this::changed);
                }else{
                    String id=choice==null?heads.get(0):choice;
                    String raw=Archive.get(app).restore(drive.download(id),mail);
                    ui.post(()->{
                        if(!foreground||closed||!mail.equals(email())||rev!=prefs.getLong("revision",0)){queue.execute(()->Archive.get(app).discard(raw));changed();return;}
                        resolving=heads;
                        app.web.evaluateJavascript("window.receiveCloud?.("+JSONObject.quote(raw)+","+JSONObject.quote(id)+","+rev+","+
                           JSONObject.quote(mail)+","+(heads.size()>1)+")",result->{
                            if("false".equals(result))queue.execute(()->Archive.get(app).discard(raw));
                        });
                    });
                }
            }catch(SecurityException|ExecutionException e){report("Google orqali qayta kiring.");}
            catch(DriveFiles.HttpError e){report(e.code==401?"Google orqali qayta kiring.":"Drive xatosi ("+e.code+"). Sozlamalar va bo‘sh joyni tekshiring.");}
            catch(Exception e){report("Sinxronlash kutilmoqda. Internet tiklanganda qayta uriniladi.");}
            finally{ui.post(()->{busy=false;if(!closed&&!email().isEmpty()&&prefs.getBoolean("dirty",false))schedule(app);});}
        });
    }
    void choose(String mail,long rev,DriveFiles.Versions v,List<String> heads){
        if(!foreground||closed||!mail.equals(email())||rev!=prefs.getLong("revision",0)||dialogOpen)return;
        dialogOpen=true;
        List<String> ids=new ArrayList<>(heads),labels=new ArrayList<>();
        for(String id:ids)labels.add("Drive · "+v.files.get(id).optString("createdTime").replace("T"," ").replace("Z"," UTC"));
        if(prefs.contains("state")){ids.add("local");labels.add("Shu telefondagi ma’lumotlar");}
        AlertDialog dialog=new AlertDialog.Builder(app).setTitle("Qaysi nusxa saqlansin?")
            .setItems(labels.toArray(new String[0]),(d,i)->new AlertDialog.Builder(app)
                .setTitle(labels.get(i)).setMessage("Tanlangan nusxa qolgan ma’lumotlarni almashtiradi. Davom etasizmi?")
                .setPositiveButton("Saqlash",(x,w)->{
                    if(mail.equals(email())&&rev==prefs.getLong("revision",0))start(null,heads,ids.get(i));
                }).setNegativeButton("Bekor qilish",null).show())
            .setNegativeButton("Keyinroq",null).create();
        dialog.setOnDismissListener(d->dialogOpen=false);
        dialog.show();
    }
    boolean dialogOpen;
    List<String> resolving;
    void resolveSelected(String id,String mail,long rev){
        if(resolving!=null&&resolving.contains(id)&&email().equals(mail)&&prefs.getLong("revision",0)==rev){
            start(null,resolving,"local");
        }
        resolving=null;
    }
}
