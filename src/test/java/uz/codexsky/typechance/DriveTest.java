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
    @Test public void snapshotsAndConflictResolution()throws Exception{
        Fake f=new Fake();
        String one="{\"days\":{},\"qazo\":{},\"tasbeh\":{},\"notes\":[\"bir\"]}";
        String two=one.replace("bir","ikki");
        String a=f.publish(f.list(),one);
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
