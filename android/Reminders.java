package uz.codexsky.typechance;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.json.*;

public final class Reminders extends BroadcastReceiver {
    static final ZoneId ZONE=ZoneId.of("Asia/Tashkent");
    static final String WEEK="uz.codexsky.typechance.WEEK", FIRE="uz.codexsky.typechance.FIRE";
    private static final String CHANNEL="daily";
    private static final String[] TITLES={"Bomdod","Xufton","Haftalik tahlil"};
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("reminders",0);}
    static boolean enabled(Context c){return prefs(c).getBoolean("enabled",false);}
    static boolean allowed(Context c){
        return (Build.VERSION.SDK_INT<33||c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0)
            && c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    static void enable(Context c,boolean on){
        prefs(c).edit().putBoolean("enabled",on).apply();
        schedule(c);
    }
    static long next(JSONObject table,int i,long now)throws Exception{
        LocalDate date=Instant.ofEpochMilli(now).atZone(ZONE).toLocalDate();
        for(int d=0;d<=7;d++,date=date.plusDays(1)){
            LocalTime time;
            if(i==2){
                if(date.getDayOfWeek()!=DayOfWeek.SUNDAY)continue;
                time=LocalTime.of(21,0);
            }else{
                String k=date.format(DateTimeFormatter.ofPattern("MM-dd",java.util.Locale.ROOT));
                JSONArray pair=table.optJSONArray(k);
                if(pair==null && k.equals("02-29"))pair=table.optJSONArray("02-28");
                if(pair==null)continue;
                time=LocalTime.parse(pair.getString(i));
            }
            long at=date.atTime(time).atZone(ZONE).toInstant().toEpochMilli();
            if(at>now)return at;
        }
        return 0;
    }
    static synchronized void schedule(Context c){
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        for(int i=0;i<3;i++){
            try{
                Intent intent=new Intent(c,Reminders.class).setAction(FIRE).putExtra("index",i);
                long at=enabled(c)&&allowed(c)?next(new JSONObject(prefs(c).getString("table","{}")),i,System.currentTimeMillis()):0;
                PendingIntent pending=PendingIntent.getBroadcast(c,i,intent.putExtra("time",at),
                    PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                if(at==0)alarms.cancel(pending);
                else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pending);
            }catch(Exception ignored){}
        }
    }
    @Override public void onReceive(Context c,Intent intent){
        int i=intent.getIntExtra("index",-1);
        long late=System.currentTimeMillis()-intent.getLongExtra("time",0);
        if(enabled(c)&&allowed(c)&&FIRE.equals(intent.getAction())&&i>=0&&i<3&&late>=0&&late<7200000){
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Eslatmalar",NotificationManager.IMPORTANCE_HIGH));
            Intent open=new Intent(c,Main.class).setAction(i==2?WEEK:Intent.ACTION_MAIN)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap=PendingIntent.getActivity(c,i,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.reminder)
                .setContentTitle(TITLES[i]).setContentText(i==2?"Hafta yakunlandi. Tahlilni ko‘rishingiz mumkin.":TITLES[i]+" vaqti kirdi.")
                .setContentIntent(tap).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
            try{nm.notify(410+i,n);}catch(SecurityException ignored){}
        }
        schedule(c);
    }
}
