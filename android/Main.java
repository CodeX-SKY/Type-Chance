package uz.codexsky.typechance;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

public class Main extends Activity implements LocationListener {
    static final String URL="https://appassets.androidplatform.net/type_chance.html";
    static final String FINE=android.Manifest.permission.ACCESS_FINE_LOCATION;
    static final String COARSE=android.Manifest.permission.ACCESS_COARSE_LOCATION;
    WebView web;
    Cloud cloud;
    LocationManager manager;
    Handler handler=new Handler(Looper.getMainLooper());
    String pending;
    boolean seeking;
    Runnable timeout=()->finishGPS(null);
    void message(String text){
        runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_LONG).show());
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        cloud=new Cloud(this);
        BackupProvider.clean(this,false);
        web=new WebView(this);
        setContentView(web);
        if(Build.VERSION.SDK_INT>=35) web.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(i.left,i.top,i.right,i.bottom);
            return WindowInsets.CONSUMED;
        });
        manager=(LocationManager)getSystemService(LOCATION_SERVICE);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSaveFormData(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest r){
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                Uri u=request.getUrl();
                if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme())&&
                    ("github.com".equals(u.getHost())||"t.me".equals(u.getHost()))){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}
                    catch(Exception e){message("Havolani ochib bo‘lmadi");}
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"TypeAndroid");
        try(InputStream input=getAssets().open("type_chance.html")){
            ByteArrayOutputStream html=new ByteArrayOutputStream();
            byte[] buf=new byte[8192];int n;
            while((n=input.read(buf))!=-1)html.write(buf,0,n);
            web.loadDataWithBaseURL(URL,html.toString("UTF-8"),"text/html","UTF-8",URL);
        }catch(IOException e){message("HTML topilmadi");}
    }
    @Override protected void onResume(){super.onResume();cloud.resume();}
    @Override protected void onPause(){cloud.pause();super.onPause();}
    public class Bridge{
        @JavascriptInterface public String read(){return Vault.read(Main.this);}
        @JavascriptInterface public boolean store(String data){
            synchronized(Cloud.lock){
                if(!Vault.store(Main.this,data,null,true))return false;
            }
            handler.post(cloud::changed);
            return true;
        }
        @JavascriptInterface public String cloudInfo(){return cloud.info();}
        @JavascriptInterface public void signIn(){handler.post(cloud::connect);}
        @JavascriptInterface public void signOut(){cloud.disconnect();}
        @JavascriptInterface public boolean clearProfile(){
            synchronized(Cloud.lock){
                cloud.disconnect();
                return cloud.prefs.edit().remove("state").remove("owner")
                    .putLong("revision",cloud.prefs.getLong("revision",0)+1).commit();
            }
        }
        @JavascriptInterface public void sync(){handler.post(()->cloud.start(null,null,null));}
        @JavascriptInterface public boolean applyCloud(String data,String id,long rev,String mail,boolean resolve){
            synchronized(Cloud.lock){
                if(!cloud.email().equals(mail)||mail.isEmpty()||rev!=cloud.prefs.getLong("revision",0))return false;
                if(!Vault.store(Main.this,data,id,resolve))return false;
            }
            cloud.report("Drive’dan tiklandi.");
            if(resolve)handler.post(()->cloud.resolveSelected(id,mail,rev+1));
            return true;
        }
        @JavascriptInterface public void locate(){runOnUiThread(()->gps(true));}
        @JavascriptInterface public void exportFile(String data){runOnUiThread(()->pick(data));}
        @JavascriptInterface public void pulse(boolean end){
            runOnUiThread(()->web.performHapticFeedback(end?HapticFeedbackConstants.LONG_PRESS:HapticFeedbackConstants.CLOCK_TICK));
        }
        @JavascriptInterface public void clearExports(){BackupProvider.clean(Main.this,true);}
        @JavascriptInterface public void drive(String data){
            try{
                JSONObject envelope=new JSONObject(data);
                if(envelope.getInt("type")!=1||!envelope.has("salt")||!envelope.has("data")||!envelope.has("iv"))throw new IOException();
                Uri uri=BackupProvider.write(Main.this,data);
                Intent send=new Intent(Intent.ACTION_SEND).setType("application/json")
                    .setPackage("com.google.android.apps.docs")
                    .putExtra(Intent.EXTRA_STREAM,uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(ClipData.newRawUri("Type",uri));
                runOnUiThread(()->{
                    try{startActivity(send);}
                    catch(Exception e){
                        message("Drive ochilmadi. Faylni saqlash uchun joy tanlang.");
                        pick(data);
                    }
                });
            }catch(Exception e){message("Drive uchun zaxira tayyorlanmadi.");}
        }
        @JavascriptInterface public void importFile(){runOnUiThread(()->pick(null));}
        @JavascriptInterface public void checkUpdate(){
            runOnUiThread(()->{
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/vnd.android.package-archive"),4);}
                catch(Exception e){message("Fayl tanlagich topilmadi");}
            });
        }
    }
    void inspectUpdate(Uri uri)throws Exception{
        File file=File.createTempFile("check",".apk",getCacheDir());
        try{
            try(InputStream in=getContentResolver().openInputStream(uri);
                OutputStream out=new FileOutputStream(file)){
                byte[] buf=new byte[16384];int n,total=0;
                while((n=in.read(buf))!=-1){
                    if((total+=n)>100000000)throw new IOException();
                    out.write(buf,0,n);
                }
            }
            PackageManager pm=getPackageManager();
            PackageInfo current=pm.getPackageInfo(getPackageName(),PackageManager.GET_SIGNATURES);
            PackageInfo candidate=pm.getPackageArchiveInfo(file.getAbsolutePath(),PackageManager.GET_SIGNATURES);
            if(candidate==null||!getPackageName().equals(candidate.packageName)||current.signatures==null||
                !Arrays.equals(current.signatures,candidate.signatures)){
                message("Paket yoki imzo mos emas. O‘rnatmang.");
            }else if(candidate.versionCode<=current.versionCode){
                message("Bu fayl yangiroq versiya emas.");
            }else{
                message("Imzo mos. Yangi versiya: "+candidate.versionName+". Fayllar orqali shu APK’ni oching.");
            }
        }finally{file.delete();}
    }
    void pick(String data){
        pending=data;
        Intent intent=new Intent(data==null?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(data==null?"*/*":"application/json");
        if(data!=null)intent.putExtra(Intent.EXTRA_TITLE,"Type-"+System.currentTimeMillis()+".json");
        try{startActivityForResult(intent,data==null?2:1);}
        catch(Exception e){pending=null;message("Fayl tanlagich topilmadi");}
    }
    @Override protected void onActivityResult(int code,int result,Intent intent){
        super.onActivityResult(code,result,intent);
        if(code==Cloud.PICK||code==Cloud.CONSENT){cloud.result(code,result,intent);return;}
        String data=pending;pending=null;
        if(result!=RESULT_OK||intent==null||intent.getData()==null)return;
        Uri uri=intent.getData();
        if(!"content".equals(uri.getScheme()))return;
        new Thread(()->{
            try{
                if(code==4){
                    inspectUpdate(uri);
                }else if(code==1){
                    if(data==null)throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(uri)){out.write(data.getBytes("UTF-8"));}
                    message("Zaxira saqlandi");
                }else if(code==2){
                    ByteArrayOutputStream out=new ByteArrayOutputStream();
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        byte[] buf=new byte[8192];int n;
                        while((n=in.read(buf))!=-1){
                            if(out.size()+n>16000000)throw new IOException();
                            out.write(buf,0,n);
                        }
                    }
                    String raw=JSONObject.quote(out.toString("UTF-8"));
                    runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("loadBackup("+raw+")",null);});
                }
            }catch(Exception e){message("Fayl bilan ishlashda xato. Qayta urinib ko‘ring.");}
        }).start();
    }
    void gps(boolean ask){
        if(seeking)return;
        boolean precise=checkSelfPermission(FINE)==0;
        if(!precise&&checkSelfPermission(COARSE)!=0){
            if(ask)requestPermissions(new String[]{FINE,COARSE},3);
            else message("Ruxsat berilmadi. Shaharni tanlang.");
            return;
        }
        seeking=true;
        try{
            String provider=precise&&manager.isProviderEnabled("gps")?"gps":"network";
            if(!manager.isProviderEnabled(provider)){finishGPS(null);return;}
            manager.requestLocationUpdates(provider,0,0,this);
            handler.postDelayed(timeout,30000);
        }catch(Exception e){finishGPS(null);}
    }
    @Override public void onRequestPermissionsResult(int c,String[] permissions,int[] grants){if(c==3)gps(false);}
    void finishGPS(Location loc){
        if(!seeking)return;
        seeking=false;handler.removeCallbacks(timeout);
        if(manager!=null)manager.removeUpdates(this);
        web.evaluateJavascript("located("+(loc==null?"":loc.getLatitude()+","+loc.getLongitude())+")",null);
    }
    public void onLocationChanged(Location l){finishGPS(l);}
    public void onProviderEnabled(String p){}
    public void onProviderDisabled(String p){finishGPS(null);}
    public void onStatusChanged(String p,int s,Bundle b){}
    @Override public void onBackPressed(){
        web.evaluateJavascript("typeof tab==='number' && tab!==0 ? (go(0),true):false",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){
        handler.removeCallbacks(timeout);
        if(manager!=null&&seeking)manager.removeUpdates(this);
        cloud.closed=true;cloud.ui.removeCallbacksAndMessages(null);
        web.destroy();super.onDestroy();
    }
}
