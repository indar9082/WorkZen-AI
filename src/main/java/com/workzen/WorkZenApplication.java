package com.workzen;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@SpringBootApplication
public class WorkZenApplication {
  public static void main(String[] args) { SpringApplication.run(WorkZenApplication.class, args); }
  @Bean CommandLineRunner seed(JdbcTemplate db, BCryptPasswordEncoder encoder) {
    return args -> {
      db.execute("CREATE TABLE IF NOT EXISTS users (id BIGINT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(120) NOT NULL, email VARCHAR(160) UNIQUE, phone VARCHAR(20), password_hash VARCHAR(100) NOT NULL, role VARCHAR(20) NOT NULL, contractor_id BIGINT NULL, daily_wage DECIMAL(10,2) DEFAULT 0, active BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)");
      db.execute("CREATE TABLE IF NOT EXISTS attendance (id BIGINT PRIMARY KEY AUTO_INCREMENT, labour_id BIGINT NOT NULL, work_date DATE NOT NULL, status VARCHAR(20) NOT NULL, check_in TIMESTAMP NULL, check_out TIMESTAMP NULL, site VARCHAR(120), marked_by BIGINT, UNIQUE KEY uq_attendance(labour_id, work_date))");
      try { db.execute("ALTER TABLE attendance ADD COLUMN attendance_units DECIMAL(3,1) NOT NULL DEFAULT 1"); } catch (Exception ignored) {}
      db.update("UPDATE attendance SET attendance_units=CASE WHEN status='HALF_DAY' THEN 0.5 WHEN status='PRESENT' THEN 1 ELSE 0 END");
      db.execute("CREATE TABLE IF NOT EXISTS transactions (id BIGINT PRIMARY KEY AUTO_INCREMENT, labour_id BIGINT NOT NULL, contractor_id BIGINT NOT NULL, txn_type VARCHAR(30) NOT NULL, amount DECIMAL(10,2) NOT NULL, mode VARCHAR(20) NOT NULL, note VARCHAR(255), txn_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP, reference_no VARCHAR(80))");
      db.execute("CREATE TABLE IF NOT EXISTS leaves (id BIGINT PRIMARY KEY AUTO_INCREMENT, labour_id BIGINT NOT NULL, from_date DATE NOT NULL, to_date DATE NOT NULL, reason VARCHAR(255), status VARCHAR(20) DEFAULT 'PENDING')");
      db.execute("CREATE TABLE IF NOT EXISTS password_otps (id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL, otp VARCHAR(10) NOT NULL, expires_at TIMESTAMP NOT NULL)");
      Integer count = db.queryForObject("SELECT COUNT(*) FROM users", Integer.class);
      if (count == 0) {
        db.update("INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)", "Demo Contractor","contractor@workzen.demo","9000000001",encoder.encode("Demo@123"),"CONTRACTOR");
        Long contractorId = db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, "contractor@workzen.demo");
        db.update("INSERT INTO users(name,email,phone,password_hash,role,contractor_id,daily_wage) VALUES(?,?,?,?,?,?,?)", "Ramesh Labour","ramesh@workzen.demo","9000000002",encoder.encode("Demo@123"),"LABOUR",contractorId,800);
        db.update("INSERT INTO users(name,email,phone,password_hash,role,contractor_id,daily_wage) VALUES(?,?,?,?,?,?,?)", "Site Supervisor","supervisor@workzen.demo","9000000003",encoder.encode("Demo@123"),"SUPERVISOR",contractorId,0);
      }
    };
  }
  @Bean BCryptPasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
}
