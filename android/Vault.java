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

final class Vault {
    static synchronized SecretKey key(boolean create)throws Exception{
        KeyStore keys=KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        if(keys.containsAlias("journal"))return (SecretKey)keys.getKey("journal",null);
        if(!create)throw new IOException();
        KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder("journal",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
        return gen.generateKey();
    }
        static String read(Context ctx){
            try{
                String value=ctx.getSharedPreferences("vault",0).getString("state",null);
                if(value==null)return "";
                return decrypt(value);
            }catch(Exception e){return "!";}
        }
        static String decrypt(String value)throws Exception{
                byte[] bytes=Base64.decode(value,Base64.NO_WRAP);
                Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,bytes,0,12));
                return new String(c.doFinal(bytes,12,bytes.length-12),"UTF-8");
        }
        static String encrypt(String data)throws Exception{
                Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE,key(true));
                byte[] iv=c.getIV(),body=c.doFinal(data.getBytes("UTF-8"));
                if(iv.length!=12)throw new IOException();
                byte[] bytes=Arrays.copyOf(iv,12+body.length);
                System.arraycopy(body,0,bytes,12,body.length);
                return Base64.encodeToString(bytes,Base64.NO_WRAP);
        }
        static boolean store(Context ctx,String data,String base,boolean pending){
            try{
                SharedPreferences p=ctx.getSharedPreferences("vault",0);
                SharedPreferences.Editor e=p.edit().putString("state",encrypt(data))
                    .putLong("revision",p.getLong("revision",0)+1);
                if(base!=null)e.putString("base",base).putLong("synced",System.currentTimeMillis());
                if(p.contains("driveAccount"))e.putBoolean("dirty",pending);
                return e.commit();
            }catch(Exception e){return false;}
        }
}
