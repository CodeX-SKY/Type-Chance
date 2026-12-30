package uz.codexsky.typechance;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import java.io.IOException;
import java.util.*;
import org.json.*;

// Local IDs never cross the Drive boundary. Each immutable day is uploaded once.
final class Archive extends SQLiteOpenHelper {
    private static Archive instance;
    static synchronized Archive get(Context c){
        if(instance==null)instance=new Archive(c.getApplicationContext());
        return instance;
    }
    private Archive(Context c){super(c,"journal.db",null,1);}
    public void onCreate(SQLiteDatabase db){
        db.execSQL("CREATE TABLE days (id TEXT PRIMARY KEY, body TEXT, remote TEXT, owner TEXT)");
        db.execSQL("CREATE INDEX remote_day ON days(remote)");
    }
    void discard(String state){
        try{
            JSONObject index=new JSONObject(state).optJSONObject("archive");
            if(index==null)return;
            Iterator<String> keys=index.keys();
            while(keys.hasNext())delete(index.getJSONObject(keys.next()).getString("id"));
        }catch(Exception ignored){}
    }
    public void onUpgrade(SQLiteDatabase db,int before,int after){throw new IllegalStateException();}
    private static String id(){return UUID.randomUUID().toString().replace("-","");}
    String write(String rows)throws Exception{
        // Avoid a CursorWindow overflow. On failure the caller retains the original live notes.
        if(rows.getBytes("UTF-8").length>1000000)throw new IOException();
        String key=id();
        getWritableDatabase().execSQL("INSERT INTO days(id,body) VALUES(?,?)",new Object[]{key,Vault.encrypt(rows)});
        return key;
    }
    String read(String key)throws Exception{
        try(Cursor c=getReadableDatabase().rawQuery("SELECT body FROM days WHERE id=?",new String[]{key})){
            if(!c.moveToFirst())throw new IOException();
            return c.isNull(0)?null:Vault.decrypt(c.getString(0));
        }
    }
    void delete(String key){getWritableDatabase().delete("days","id=?",new String[]{key});}
    private String remote(String key,String mail)throws Exception{
        try(Cursor c=getReadableDatabase().rawQuery("SELECT remote,owner FROM days WHERE id=?",new String[]{key})){
            if(!c.moveToFirst())throw new IOException();
            if(c.isNull(0))return null;
            if(!mail.equals(Vault.decrypt(c.getString(1))))throw new IOException();
            return c.getString(0);
        }
    }
    String fetch(Context ctx,String key)throws Exception{
        String mail=ctx.getSharedPreferences("vault",0).getString("driveAccount","");
        String file=remote(key,mail);
        if(file==null||mail.isEmpty())throw new IOException();
        String rows=new DriveFiles(Cloud.token(ctx,mail)).downloadDay(file);
        getWritableDatabase().execSQL("UPDATE days SET body=? WHERE id=?",new Object[]{Vault.encrypt(rows),key});
        return rows;
    }
    String publish(String raw,DriveFiles drive,String mail)throws Exception{
        JSONObject state=new JSONObject(raw), index=state.optJSONObject("archive");
        if(index==null)return raw;
        Iterator<String> keys=index.keys();
        while(keys.hasNext()){
            JSONObject ref=index.getJSONObject(keys.next());
            String key=ref.getString("id"), file=remote(key,mail);
            if(file==null){
                file=drive.uploadDay(read(key));
                getWritableDatabase().execSQL("UPDATE days SET remote=?,owner=? WHERE id=?",
                    new Object[]{file,Vault.encrypt(mail),key});
            }
            ref.put("id",file);
        }
        return state.toString();
    }
    String restore(String raw,String mail)throws Exception{
        JSONObject state=new JSONObject(raw), index=state.optJSONObject("archive");
        if(index==null || index.length()==0)return raw;
        SQLiteDatabase db=getWritableDatabase();
        String owner=Vault.encrypt(mail);
        db.beginTransaction();
        try{
            Iterator<String> keys=index.keys();
            while(keys.hasNext()){
                JSONObject ref=index.getJSONObject(keys.next());
                String key=id(),file=ref.getString("id");
                if(!file.matches("[a-zA-Z0-9_-]+"))throw new IOException();
                // Keep the offline cache for unchanged days when a newer snapshot arrives.
                String cached=null;
                try(Cursor c=db.rawQuery("SELECT owner,body FROM days WHERE remote=? AND body IS NOT NULL",new String[]{file})){
                    while(c.moveToNext())if(mail.equals(Vault.decrypt(c.getString(0)))){
                        cached=c.getString(1); break;
                    }
                }
                db.execSQL("INSERT INTO days(id,remote,owner,body) VALUES(?,?,?,?)",new Object[]{key,file,owner,cached});
                ref.put("id",key);
            }
            db.setTransactionSuccessful();
            return state.toString();
        }finally{db.endTransaction();}
    }
}
