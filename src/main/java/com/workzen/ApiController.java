package com.workzen;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@CrossOrigin
public class ApiController {
  private final JdbcTemplate db;
  private final BCryptPasswordEncoder encoder;
  private final Map<String, Long> sessions = new ConcurrentHashMap<>();
  private final Map<String, String> otpCache = new ConcurrentHashMap<>();
  public ApiController(JdbcTemplate db, BCryptPasswordEncoder encoder) { this.db=db; this.encoder=encoder; }

  private Map<String,Object> user(long id) {
    return db.queryForMap("SELECT id,name,email,phone,role,contractor_id,daily_wage FROM users WHERE id=?", id);
  }
  private long auth(String token) {
    if (token == null || !sessions.containsKey(token.replace("Bearer ",""))) throw new RuntimeException("Please log in again");
    return sessions.get(token.replace("Bearer ",""));
  }
  private Map<String,Object> currentUser(String token) { return user(auth(token)); }
  private String role(Map<String,Object> u) { return String.valueOf(u.get("role")); }
  private long contractorId(Map<String,Object> u) { return "CONTRACTOR".equals(role(u)) ? ((Number)u.get("id")).longValue() : ((Number)u.get("contractor_id")).longValue(); }
  private void require(Map<String,Object> u, String... roles) {
    if (Arrays.stream(roles).noneMatch(r -> r.equals(role(u)))) throw new RuntimeException("You do not have permission for this action");
  }
  private List<Map<String,Object>> labour(long contractorId) {
    return db.queryForList("SELECT id,name,email,phone,daily_wage,role FROM users WHERE contractor_id=? AND role='LABOUR' AND active=TRUE ORDER BY name", contractorId);
  }
  @PostMapping("/register") public Map<String,Object> register(@RequestBody Map<String,String> b) {
    String name=b.getOrDefault("name","").trim();
    String email=b.getOrDefault("email","").trim().toLowerCase(Locale.ROOT);
    String phone=b.getOrDefault("phone","").replaceAll("[\\s-]","");
    String password=b.getOrDefault("password","");
    if(name.length()<2 || name.length()>120) throw new RuntimeException("Enter a name between 2 and 120 characters");
    if(!email.matches("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")) throw new RuntimeException("Enter a valid email address");
    if(!phone.matches("^[0-9]{10,15}$")) throw new RuntimeException("Enter a valid phone number with 10 to 15 digits");
    if(password.length()<8) throw new RuntimeException("Password must contain at least 8 characters");
    Integer duplicate=db.queryForObject("SELECT COUNT(*) FROM users WHERE email=? OR phone=?",Integer.class,email,phone);
    if(duplicate!=null && duplicate>0) throw new RuntimeException("An account with this email or phone number already exists. Please log in instead.");
    db.update("INSERT INTO users(name,email,phone,password_hash,role,contractor_id,daily_wage,active) VALUES(?,?,?,?, 'CONTRACTOR',NULL,0,TRUE)",
      name,email,phone,encoder.encode(password));
    long id=db.queryForObject("SELECT LAST_INSERT_ID()",Long.class);
    String session=UUID.randomUUID().toString();
    sessions.put(session,id);
    return Map.of("message","Contractor account created","token",session,"user",user(id));
  }
  @PostMapping("/login") public Map<String,Object> login(@RequestBody Map<String,String> b) {
    String login=b.getOrDefault("login",""); String pass=b.getOrDefault("password","");
    List<Map<String,Object>> rows=db.queryForList("SELECT * FROM users WHERE email=? OR phone=?",login,login);
    if(rows.isEmpty() || !encoder.matches(pass,String.valueOf(rows.get(0).get("password_hash")))) throw new RuntimeException("Invalid username or password");
    long id=((Number)rows.get(0).get("id")).longValue(); String token=UUID.randomUUID().toString();
    sessions.put(token,id); return Map.of("token",token,"user",user(id));
  }
  @GetMapping("/me") public Map<String,Object> me(@RequestHeader("Authorization") String t) { return currentUser(t); }
  @PostMapping("/users") public Map<String,Object> createUser(@RequestHeader("Authorization") String t,@RequestBody Map<String,Object> b) {
    Map<String,Object> u=currentUser(t); require(u,"CONTRACTOR");
    String r=String.valueOf(b.getOrDefault("role","LABOUR"));
    if(!List.of("LABOUR","SUPERVISOR").contains(r)) throw new RuntimeException("Only labour or supervisor accounts can be created");
    String email=String.valueOf(b.getOrDefault("email","")).trim();
    if(email.isBlank()) email=null;
    String phone=String.valueOf(b.getOrDefault("phone","")).trim();
    String password=String.valueOf(b.getOrDefault("password","WorkZen@123"));
    BigDecimal wage=new BigDecimal(String.valueOf(b.getOrDefault("dailyWage",0)));
    db.update("INSERT INTO users(name,email,phone,password_hash,role,contractor_id,daily_wage) VALUES(?,?,?,?,?,?,?)",
      b.get("name"),email,phone,encoder.encode(password),r,contractorId(u),wage);
    return user(db.queryForObject("SELECT LAST_INSERT_ID()",Long.class));
  }
  @GetMapping("/labour") public List<Map<String,Object>> listLabour(@RequestHeader("Authorization") String t) {
    Map<String,Object> u=currentUser(t); require(u,"CONTRACTOR","SUPERVISOR"); return labour(contractorId(u));
  }
  @PostMapping("/attendance") public Map<String,Object> attendance(@RequestHeader("Authorization") String t,@RequestBody Map<String,Object> b) {
    Map<String,Object> u=currentUser(t); require(u,"CONTRACTOR","SUPERVISOR");
    long labourId=Long.parseLong(String.valueOf(b.get("labourId")));
    Map<String,Object> l=db.queryForMap("SELECT id FROM users WHERE id=? AND contractor_id=? AND role='LABOUR'",labourId,contractorId(u));
    LocalDate date=LocalDate.parse(String.valueOf(b.getOrDefault("date",LocalDate.now().toString())));
    String status=String.valueOf(b.getOrDefault("status","PRESENT")).toUpperCase();
    BigDecimal units=new BigDecimal(String.valueOf(b.getOrDefault("units", "PRESENT".equals(status) ? "1" : "HALF_DAY".equals(status) ? "0.5" : "0")));
    if(!List.of("PRESENT","ABSENT","HALF_DAY","LEAVE").contains(status)) throw new RuntimeException("Invalid attendance status");
    if (units.compareTo(BigDecimal.ZERO) < 0 || units.compareTo(new BigDecimal("3")) > 0) throw new RuntimeException("Attendance units must be between 0 and 3");
    if ("HALF_DAY".equals(status)) units=new BigDecimal("0.5");
    if (!"PRESENT".equals(status)) units=BigDecimal.ZERO;
    db.update("INSERT INTO attendance(labour_id,work_date,status,attendance_units,check_in,site,marked_by) VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),attendance_units=VALUES(attendance_units),site=VALUES(site),marked_by=VALUES(marked_by)",
      labourId,Date.valueOf(date),status,units,"PRESENT".equals(status)?java.sql.Timestamp.valueOf(LocalDateTime.now()):null,b.getOrDefault("site","Main site"),u.get("id"));
    return Map.of("message","Attendance saved","labourId",labourId,"date",date.toString(),"status",status,"units",units);
  }
  @GetMapping("/attendance") public List<Map<String,Object>> attendanceList(@RequestHeader("Authorization") String t,@RequestParam(required=false) String month,@RequestParam(required=false,defaultValue="false") boolean all,@RequestParam(required=false) Long labourId) {
    Map<String,Object> u=currentUser(t);
    if("LABOUR".equals(role(u))) return db.queryForList("SELECT a.*,u.name labour_name FROM attendance a JOIN users u ON u.id=a.labour_id WHERE a.labour_id=? ORDER BY work_date DESC",u.get("id"));
    require(u,"CONTRACTOR","SUPERVISOR");
    if(labourId!=null) {
      db.queryForObject("SELECT id FROM users WHERE id=? AND contractor_id=? AND role='LABOUR'",Long.class,labourId,contractorId(u));
      if(all) return db.queryForList("SELECT a.*,u.name labour_name FROM attendance a JOIN users u ON u.id=a.labour_id WHERE u.contractor_id=? AND a.labour_id=? ORDER BY work_date DESC",contractorId(u),labourId);
      String lm=month==null?LocalDate.now().toString().substring(0,7):month;
      return db.queryForList("SELECT a.*,u.name labour_name FROM attendance a JOIN users u ON u.id=a.labour_id WHERE u.contractor_id=? AND a.labour_id=? AND DATE_FORMAT(a.work_date,'%Y-%m')=? ORDER BY work_date DESC",contractorId(u),labourId,lm);
    }
    if(all) return db.queryForList("SELECT a.*,u.name labour_name FROM attendance a JOIN users u ON u.id=a.labour_id WHERE u.contractor_id=? ORDER BY work_date DESC",contractorId(u));
    String m=month==null?LocalDate.now().toString().substring(0,7):month;
    return db.queryForList("SELECT a.*,u.name labour_name FROM attendance a JOIN users u ON u.id=a.labour_id WHERE u.contractor_id=? AND DATE_FORMAT(a.work_date,'%Y-%m')=? ORDER BY work_date DESC",contractorId(u),m);
  }
  @PostMapping("/transactions") public Map<String,Object> transaction(@RequestHeader("Authorization") String t,@RequestBody Map<String,Object> b) {
    Map<String,Object> u=currentUser(t); require(u,"CONTRACTOR");
    long lid=Long.parseLong(String.valueOf(b.get("labourId")));
    db.queryForMap("SELECT id FROM users WHERE id=? AND contractor_id=? AND role='LABOUR'",lid,contractorId(u));
    String type=String.valueOf(b.getOrDefault("type","KHARCHA")).toUpperCase();
    if(!List.of("KHARCHA","TRAVEL","PAYMENT","ADVANCE","PETROL_ADVANCE","OTHER_ADVANCE").contains(type)) throw new RuntimeException("Invalid transaction type");
    BigDecimal amount=new BigDecimal(String.valueOf(b.get("amount")));
    if(amount.signum()<=0) throw new RuntimeException("Amount must be greater than zero");
    String mode=String.valueOf(b.getOrDefault("mode","CASH")).toUpperCase();
    if(!List.of("CASH","UPI","BANK","DEMO_UPI").contains(mode)) throw new RuntimeException("Invalid payment mode");
    String ref="WZ-"+UUID.randomUUID().toString().substring(0,8).toUpperCase();
    db.update("INSERT INTO transactions(labour_id,contractor_id,txn_type,amount,mode,note,reference_no) VALUES(?,?,?,?,?,?,?)",
      lid,contractorId(u),type,amount,mode,b.getOrDefault("note",""),ref);
    return Map.of("message","Transaction recorded","reference",ref);
  }
  @GetMapping("/transactions") public List<Map<String,Object>> transactions(@RequestHeader("Authorization") String t,@RequestParam(required=false) Long labourId,@RequestParam(required=false) String month,@RequestParam(required=false,defaultValue="false") boolean all) {
    Map<String,Object> u=currentUser(t);
    if("LABOUR".equals(role(u))) {
      if(all) return db.queryForList("SELECT * FROM transactions WHERE labour_id=? ORDER BY txn_date DESC",u.get("id"));
      String lm=month==null?LocalDate.now().toString().substring(0,7):month;
      return db.queryForList("SELECT * FROM transactions WHERE labour_id=? AND DATE_FORMAT(txn_date,'%Y-%m')=? ORDER BY txn_date DESC",u.get("id"),lm);
    }
    require(u,"CONTRACTOR","SUPERVISOR");
    if(labourId!=null) db.queryForObject("SELECT id FROM users WHERE id=? AND contractor_id=? AND role='LABOUR'",Long.class,labourId,contractorId(u));
    if(all) return labourId==null?db.queryForList("SELECT * FROM transactions WHERE contractor_id=? ORDER BY txn_date DESC",contractorId(u)):db.queryForList("SELECT * FROM transactions WHERE contractor_id=? AND labour_id=? ORDER BY txn_date DESC",contractorId(u),labourId);
    String lm=month==null?LocalDate.now().toString().substring(0,7):month;
    if(labourId!=null) return db.queryForList("SELECT * FROM transactions WHERE contractor_id=? AND labour_id=? AND DATE_FORMAT(txn_date,'%Y-%m')=? ORDER BY txn_date DESC",contractorId(u),labourId,lm);
    return db.queryForList("SELECT * FROM transactions WHERE contractor_id=? AND DATE_FORMAT(txn_date,'%Y-%m')=? ORDER BY txn_date DESC",contractorId(u),lm);
  }
  @GetMapping("/summary") public Map<String,Object> summary(@RequestHeader("Authorization") String t) {
    Map<String,Object> u=currentUser(t); long cid=contractorId(u);
    if("LABOUR".equals(role(u))) {
      long id=((Number)u.get("id")).longValue();
      return db.queryForMap("SELECT COALESCE(SUM(CASE WHEN txn_type='PAYMENT' THEN amount ELSE 0 END),0) paid, COALESCE(SUM(CASE WHEN txn_type IN ('KHARCHA','ADVANCE') THEN amount ELSE 0 END),0) advances, COALESCE(SUM(CASE WHEN txn_type='TRAVEL' THEN amount ELSE 0 END),0) travel FROM transactions WHERE labour_id=?",id);
    }
    return db.queryForMap("SELECT (SELECT COUNT(*) FROM users WHERE contractor_id=? AND role='LABOUR' AND active=TRUE) labour_count,(SELECT COUNT(*) FROM attendance a JOIN users u ON u.id=a.labour_id WHERE u.contractor_id=? AND a.work_date=CURDATE() AND a.status='PRESENT') present_today,(SELECT COALESCE(SUM(amount),0) FROM transactions WHERE contractor_id=? AND txn_type='PAYMENT' AND DATE_FORMAT(txn_date,'%Y-%m')=DATE_FORMAT(CURDATE(),'%Y-%m')) paid_month",cid,cid,cid);
  }
  @PostMapping("/leaves") public Map<String,Object> leave(@RequestHeader("Authorization") String t,@RequestBody Map<String,Object> b) {
    Map<String,Object> u=currentUser(t); require(u,"LABOUR");
    db.update("INSERT INTO leaves(labour_id,from_date,to_date,reason) VALUES(?,?,?,?)",u.get("id"),Date.valueOf(LocalDate.parse(String.valueOf(b.get("fromDate")))),Date.valueOf(LocalDate.parse(String.valueOf(b.get("toDate")))),b.getOrDefault("reason",""));
    return Map.of("message","Leave request submitted");
  }
  @GetMapping("/leaves") public List<Map<String,Object>> leaves(@RequestHeader("Authorization") String t) {
    Map<String,Object> u=currentUser(t);
    if("LABOUR".equals(role(u))) return db.queryForList("SELECT * FROM leaves WHERE labour_id=? ORDER BY id DESC",u.get("id"));
    require(u,"CONTRACTOR"); return db.queryForList("SELECT l.*,u.name labour_name FROM leaves l JOIN users u ON u.id=l.labour_id WHERE u.contractor_id=? ORDER BY l.id DESC",contractorId(u));
  }
  @PatchMapping("/leaves/{id}") public Map<String,Object> updateLeave(@RequestHeader("Authorization") String t,@PathVariable long id,@RequestBody Map<String,String> b) {
    Map<String,Object> u=currentUser(t); require(u,"CONTRACTOR");
    db.update("UPDATE leaves l JOIN users x ON x.id=l.labour_id SET l.status=? WHERE l.id=? AND x.contractor_id=?",b.get("status"),id,contractorId(u));
    return Map.of("message","Leave updated");
  }
  @PostMapping("/forgot-password") public Map<String,Object> forgot(@RequestBody Map<String,String> b) {
    String login=b.getOrDefault("login",""); List<Map<String,Object>> rows=db.queryForList("SELECT id FROM users WHERE email=? OR phone=?",login,login);
    if(rows.isEmpty()) return Map.of("message","If the account exists, an OTP has been generated");
    long id=((Number)rows.get(0).get("id")).longValue(); String otp=String.valueOf(100000+new Random().nextInt(900000));
    otpCache.put(login,otp); System.out.println("WORKZEN DEMO OTP for "+login+": "+otp);
    return Map.of("message","Demo OTP generated. Check backend console.","demoOtp",otp);
  }
  @PostMapping("/reset-password") public Map<String,Object> reset(@RequestBody Map<String,String> b) {
    String login=b.getOrDefault("login",""); String otp=b.getOrDefault("otp","");
    if(!otp.equals(otpCache.get(login))) throw new RuntimeException("Invalid OTP");
    String pass=b.getOrDefault("newPassword","");
    if(pass.length()<8) throw new RuntimeException("Password must contain at least 8 characters");
    db.update("UPDATE users SET password_hash=? WHERE email=? OR phone=?",encoder.encode(pass),login,login); otpCache.remove(login);
    return Map.of("message","Password changed successfully");
  }
}
