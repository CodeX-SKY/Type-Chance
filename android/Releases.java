package uz.codexsky.typechance;

import java.io.*;
import java.net.*;
import java.util.Locale;
import java.util.regex.*;
import org.json.*;

final class Releases {
    private static final Pattern TAG=Pattern.compile("v?([0-9]{1,9})\\.([0-9]{1,9})\\.([0-9]{1,9})",Pattern.CASE_INSENSITIVE);

    static String describe(JSONObject release,String current)throws Exception{
        String tag=release.getString("tag_name");
        Matcher next=TAG.matcher(tag), installed=TAG.matcher(current);
        if(release.optBoolean("draft")||release.optBoolean("prerelease"))return "Barqaror reliz topilmadi.";
        if(!next.matches()||!installed.matches())return "Versiyani GitHub’da solishtiring.";
        for(int i=1;i<=3;i++){
            int diff=Integer.parseInt(next.group(i))-Integer.parseInt(installed.group(i));
            if(diff<0)break;
            if(diff>0){
                JSONArray assets=release.getJSONArray("assets");
                for(int j=0;j<assets.length();j++){
                    JSONObject a=assets.getJSONObject(j);
                    if("uploaded".equals(a.optString("state")) && a.optString("name").toLowerCase(Locale.ROOT).endsWith(".apk"))
                        return "Yangi versiya "+tag+" tayyor. GitHub’dan APK’ni yuklab oling.";
                }
                return tag+" relizida APK hozircha yo‘q.";
            }
        }
        return "Sizda eng yangi versiya o‘rnatilgan.";
    }
    static String latest(){
        HttpURLConnection c=null;
        try{
            c=(HttpURLConnection)new URL("https://api.github.com/repos/CodeX-SKY/Type-Chance/releases/latest").openConnection();
            c.setRequestProperty("Accept","application/vnd.github+json");
            c.setRequestProperty("User-Agent","Deeds/"+BuildConfig.VERSION_NAME);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(9000);
            c.setReadTimeout(12000);
            int status=c.getResponseCode();
            if(status==404)return "Ochiq barqaror reliz topilmadi.";
            if(status==403||status==429)return "GitHub so‘rovlar chegarasi. Keyinroq urinib ko‘ring.";
            if(status!=200)throw new IOException();
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192]; int n;
                while((n=in.read(buf))!=-1){
                    if(out.size()+n>1500000)throw new IOException();
                    out.write(buf,0,n);
                }
                return describe(new JSONObject(out.toString("UTF-8")),BuildConfig.VERSION_NAME);
            }
        }catch(Exception e){return "GitHub bilan bog‘lanib bo‘lmadi. Internetni tekshiring.";}
        finally{if(c!=null)c.disconnect();}
    }
}
