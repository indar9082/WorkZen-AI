package com.workzen;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestControllerAdvice
public class ApiExceptionHandler {
 @ExceptionHandler(Exception.class) public ResponseEntity<Map<String,String>> handle(Exception e) {
  String message=e.getMessage()==null?"Request failed":e.getMessage();
  if(message.contains("Duplicate entry")) message="Email or phone number already exists";
  return ResponseEntity.badRequest().body(Map.of("error",message));
 }
}
