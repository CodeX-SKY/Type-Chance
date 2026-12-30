package uz.codexsky.typechance;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** Immutable snapshots. Concurrent writers create siblings instead of overwriting each other. */
class DriveFiles {
    private final String token;
    private static final String FILES="/drive/v3/files";
    static final String NAME="type-chance-v1.json";
    static final int LIMIT=16000000;
    static class HttpError extends IOException {
        final int code;
        HttpError(int code){this.code=code;}
    }
    DriveFiles(String token){this.token=token;}
    String request(String method,String path,String type,String body)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL("https://www.googleapis.com"+path).openConnection();
        try{
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(12000);
            c.setReadTimeout(25000);
            c.setRequestMethod(method);
            c.setRequestProperty("Authorization","Bearer "+token);
            if(body!=null){
                byte[] bytes=body.getBytes(StandardCharsets.UTF_8);
                c.setRequestProperty("Content-Type",type);
                c.setFixedLengthStreamingMode(bytes.length);
                c.setDoOutput(true);
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();
            if(status<200||status>=300)throw new HttpError(status);
            if(status==204)return "";
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];
                int n;
                while((n=in.read(buf))!=-1){
                    if(out.size()+n>LIMIT)throw new IOException();
                    out.write(buf,0,n);
                }
                return out.toString("UTF-8");
            }
        }finally{c.disconnect();}
    }
    static class Versions{
        final Map<String,JSONObject> files=new LinkedHashMap<>();
        final Set<String> parents=new HashSet<>();
        void add(JSONObject f)throws Exception{
            String id=f.getString("id");
            if(!id.matches("[a-zA-Z0-9_-]+"))throw new IOException();
            files.put(id,f);
            Iterator<String> keys=f.getJSONObject("appProperties").keys();
            while(keys.hasNext()){
                String k=keys.next();
                if(k.startsWith("parent"))parents.add(f.getJSONObject("appProperties").getString(k));
            }
        }
        List<String> heads(){
            List<String> result=new ArrayList<>(files.keySet());
            result.removeAll(parents);
            Collections.sort(result);
            return result;
        }
    }
    Versions list()throws Exception{
        Versions set=new Versions();
        String page="";
        do{
            String query=URLEncoder.encode("trashed = false and name = '"+NAME+"'","UTF-8");
            JSONObject r=new JSONObject(request("GET",FILES+"?spaces=appDataFolder&q="+query+
                "&fields=nextPageToken,incompleteSearch,files(id,createdTime,appProperties)&pageSize=100"+page,null,null));
            if(r.optBoolean("incompleteSearch"))throw new IOException();
            JSONArray files=r.getJSONArray("files");
            for(int i=0;i<files.length();i++)set.add(files.getJSONObject(i));
            page=r.optString("nextPageToken","");
            if(!page.isEmpty())page="&pageToken="+URLEncoder.encode(page,"UTF-8");
        }while(!page.isEmpty());
        if(!set.files.isEmpty()&&set.heads().isEmpty())throw new IOException();
        return set;
    }
    String download(String id)throws Exception{
        if(!id.matches("[a-zA-Z0-9_-]+"))throw new IOException();
        JSONObject data=new JSONObject(request("GET",FILES+"/"+id+"?alt=media",null,null));
        int schema=data.getInt("schema");
        if(schema!=1&&schema!=2)throw new IOException();
        JSONObject state=data.getJSONObject("state");
        state.getJSONObject("days");state.getJSONObject("qazo");state.getJSONArray("notes");state.getJSONObject("tasbeh");
        return state.toString();
    }
    String uploadDay(String rows)throws Exception{
        JSONObject meta=new JSONObject().put("name","journal-"+UUID.randomUUID()+".json")
            .put("parents",new JSONArray().put("appDataFolder"));
        return multipart(meta,new JSONObject().put("journal",new JSONArray(rows)).toString());
    }
    String downloadDay(String id)throws Exception{
        if(!id.matches("[a-zA-Z0-9_-]+"))throw new IOException();
        return new JSONObject(request("GET",FILES+"/"+id+"?alt=media",null,null)).getJSONArray("journal").toString();
    }
    String publish(Versions versions,String data)throws Exception{
        JSONObject props=new JSONObject().put("format","2");
        int i=0;
        for(String parent:versions.heads())props.put("parent"+i++,parent);
        JSONObject meta=new JSONObject().put("name",NAME).put("parents",new JSONArray().put("appDataFolder")).put("appProperties",props);
        String payload=new JSONObject().put("schema",2).put("state",new JSONObject(data)).toString();
        return multipart(meta,payload);
    }
    private String multipart(JSONObject meta,String payload)throws Exception{
        String boundary="type"+UUID.randomUUID();
        if(payload.getBytes(StandardCharsets.UTF_8).length>LIMIT)throw new IOException();
        String part="--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n";
        String body=part+meta+"\r\n"+part+payload+"\r\n--"+boundary+"--\r\n";
        String id=new JSONObject(request("POST","/upload"+FILES+"?uploadType=multipart&fields=id",
            "multipart/related; boundary="+boundary,body)).getString("id");
        if(id.isEmpty())throw new IOException();
        return id;
    }
    // Retain both the current state and its direct predecessors. Never delete a competing head.
    void prune(Versions versions){
        for(String id:versions.parents){
            if(!versions.files.containsKey(id))continue;
            try{request("DELETE",FILES+"/"+id,null,null);}catch(Exception ignored){break;}
        }
    }
}
