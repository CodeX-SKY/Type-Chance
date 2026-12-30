package uz.codexsky.typechance;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;

/** Only opaque, read-only URI grants for individual encrypted snapshots. */
public final class BackupProvider extends ContentProvider {
    static final String ROOT="content://uz.codexsky.typechance.backup/";
    static final long TTL=24*60*60*1000L;

    static File directory(Context context){
        return new File(context.getCacheDir(),"drive-snapshots");
    }
    static void clean(Context context,boolean all){
        File[] files=directory(context).listFiles();
        if(files!=null)for(File f:files){
            if(all||System.currentTimeMillis()-f.lastModified()>TTL)f.delete();
        }
    }
    static Uri write(Context context,String encrypted)throws IOException{
        clean(context,false);
        File dir=directory(context);
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException();
        String name=UUID.randomUUID().toString();
        try(OutputStream out=new FileOutputStream(new File(dir,name))){
            out.write(encrypted.getBytes("UTF-8"));
        }
        return Uri.parse(ROOT+name);
    }
    private File resolve(Uri uri){
        String name=uri.getLastPathSegment();
        if(name==null||!name.matches("[a-f0-9-]{36}")||!uri.toString().equals(ROOT+name))
            throw new SecurityException();
        File f=new File(directory(getContext()),name);
        if(!f.isFile()||System.currentTimeMillis()-f.lastModified()>TTL)throw new IllegalArgumentException();
        return f;
    }
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){return "application/json";}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
        if(!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(resolve(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort){
        File f=resolve(uri);
        if(projection==null)projection=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor result=new MatrixCursor(projection);
        MatrixCursor.RowBuilder row=result.newRow();
        for(String col:projection){
            if(OpenableColumns.DISPLAY_NAME.equals(col))row.add("Deeds-"+f.lastModified()+".json");
            else if(OpenableColumns.SIZE.equals(col))row.add(f.length());
            else row.add(null);
        }
        return result;
    }
    public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    public int delete(Uri uri,String s,String[] args){throw new UnsupportedOperationException();}
    public int update(Uri uri,ContentValues values,String s,String[] args){throw new UnsupportedOperationException();}
}
