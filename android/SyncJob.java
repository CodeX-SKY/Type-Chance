package uz.codexsky.typechance;
import android.app.job.*;
import android.content.*;
import java.util.concurrent.*;

public final class SyncJob extends JobService {
    volatile boolean stopped;
    @Override public boolean onStartJob(JobParameters job){
        stopped=false;
        Cloud.queue.execute(()->{
            boolean again=false;
            try{
                SharedPreferences p=getSharedPreferences("vault",0);
                String mail=p.getString("driveAccount","");
                if(mail.isEmpty()||!p.getBoolean("dirty",false))return;
                DriveFiles d=new DriveFiles(Cloud.token(this,mail));
                DriveFiles.Versions v=d.list();
                if(stopped||!"push".equals(Cloud.action(v.heads(),p.getString("base",""),true)))return;
                Cloud.upload(this,p,d,v,mail,p.getLong("revision",0));
                again=p.getBoolean("dirty",false);
            }catch(SecurityException|ExecutionException ignored){}
            catch(Exception e){again=true;}
            finally{if(!stopped)jobFinished(job,again);}
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){stopped=true;return true;}
}
