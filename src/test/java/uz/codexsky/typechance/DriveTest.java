package uz.codexsky.typechance;
import org.junit.Test;
import static org.junit.Assert.*;
import java.util.*;
import org.json.*;

public class DriveTest {
    @Test public void isolateDifferentGoogleAccounts(){
        assertFalse(Cloud.switching("","a@example.org"));
        assertFalse(Cloud.switching("a@example.org","a@example.org"));
        assertTrue(Cloud.switching("a@example.org","b@example.org"));
    }
    @Test public void newPhonePullsBeforeWriting(){
        assertEquals("pull",Cloud.action(List.of("a"),"",false));
        assertEquals("idle",Cloud.action(List.of(),"",false));
        assertEquals("push",Cloud.action(List.of(),"",true));
        assertEquals("choose",Cloud.action(List.of("a"),"",true));
    }
    @Test public void simultaneousEditsAlwaysAsk(){
        assertEquals("choose",Cloud.action(List.of("a","b"),"b",false));
        assertEquals("choose",Cloud.action(List.of("b"),"a",true));
        assertEquals("missing",Cloud.action(List.of(),"a",true));
        assertEquals("push",Cloud.action(List.of("b"),"b",true));
        assertEquals("pull",Cloud.action(List.of("b"),"a",false));
        assertEquals("idle",Cloud.action(List.of("b"),"b",false));
    }
    static class Fake extends DriveFiles {
        Map<String,JSONObject> files=new LinkedHashMap<>();
        Map<String,String> data=new HashMap<>();
        int serial;
        Fake(){super("not-a-token");}
        String request(String method,String path,String type,String body)throws Exception{
            if(method.equals("POST")){
                String boundary=type.substring(type.indexOf("=")+1);
                String[] parts=body.split("--"+boundary);
                JSONObject f=new JSONObject(parts[1].split("\r\n\r\n")[1]);
                assertEquals("appDataFolder",f.getJSONArray("parents").get(0));
                String id="s"+(++serial);
                files.put(id,f.put("id",id));data.put(id,parts[2].split("\r\n\r\n")[1]);
                return f.toString();
            }
            if(method.equals("DELETE")){files.remove(path.substring(path.lastIndexOf('/')+1));return "";}
            if(path.contains("alt=media"))return data.get(path.substring(path.lastIndexOf('/')+1,path.indexOf('?')));
            assertTrue(path.contains("spaces=appDataFolder"));
            return new JSONObject().put("files",new JSONArray(files.values())).toString();
        }
    }
    @Test public void stableReleaseComparison()throws Exception{
        JSONObject r=new JSONObject().put("tag_name","v1.10.0").put("assets",new JSONArray());
        assertTrue(Releases.describe(r,"1.9.0").contains("yo‘q"));
        r.getJSONArray("assets").put(new JSONObject().put("name","app.apk").put("state","uploaded"));
        assertTrue(Releases.describe(r,"1.9.0").contains("tayyor"));
        assertTrue(Releases.describe(r,"1.10.0").contains("o‘rnatilgan"));
        assertTrue(Releases.describe(r,"2.0.0").contains("o‘rnatilgan"));
        assertFalse(Releases.describe(r.put("prerelease",true),"1.0.0").contains("tayyor"));
    }
    @Test public void journalHasSeparateDriveFiles()throws Exception{
        Fake f=new Fake();
        String notes="[{\"date\":\"2026-01-01\",\"text\":\"arxiv\"}]";
        String id=f.uploadDay(notes);
        assertEquals("arxiv",new JSONArray(f.downloadDay(id)).getJSONObject(0).getString("text"));
        assertNotEquals(DriveFiles.NAME,f.files.get(id).getString("name"));
    }
    private long at(String local){return java.time.LocalDateTime.parse(local).atZone(Reminders.ZONE).toInstant().toEpochMilli();}
    @Test public void scheduleRespectsTashkentAndWeekBoundary()throws Exception{
        JSONObject times=new JSONObject("{\"12-27\":[\"06:01\",\"19:22\"],\"12-28\":[\"06:02\",\"19:23\"]}");
        long now=at("2026-12-27T06:01");
        assertEquals(at("2026-12-28T06:02"),Reminders.next(times,0,now));
        assertEquals(at("2026-12-27T19:22"),Reminders.next(times,1,now));
        assertEquals(at("2026-12-27T21:00"),Reminders.next(times,2,now));
        assertEquals(at("2027-01-03T21:00"),Reminders.next(times,2,at("2026-12-27T21:01")));
        assertEquals(at("2026-12-27T00:00"),Reports.midnight(now));
    }
    @Test public void snapshotsAndConflictResolution()throws Exception{
        Fake f=new Fake();
        String one="{\"days\":{},\"qazo\":{},\"tasbeh\":{},\"notes\":[\"bir\"]}";
        String two=one.replace("bir","ikki");
        String a=f.publish(f.list(),one);
        assertEquals(2,new JSONObject(f.data.get(a)).getInt("schema"));
        f.data.put(a,new JSONObject(f.data.get(a)).put("schema",1).toString());
        assertEquals("bir",new JSONObject(f.download(a)).getJSONArray("notes").get(0));
        DriveFiles.Versions seen=f.list();
        String b=f.publish(seen,two);
        String c=f.publish(seen,one);
        assertEquals(List.of(b,c),f.list().heads());
        assertEquals("ikki",new JSONObject(f.download(b)).getJSONArray("notes").get(0));
        DriveFiles.Versions all=f.list();
        String last=f.publish(all,two);
        f.prune(all);
        assertFalse(f.files.containsKey(a));
        assertEquals(List.of(last),f.list().heads());
        assertEquals("ikki",new JSONObject(f.download(last)).getJSONArray("notes").get(0));
    }
}
