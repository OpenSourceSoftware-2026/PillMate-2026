require("dotenv").config({ override: true });

const mysql = require("mysql2");

console.log("db.js 실행됨");

// 단일 커넥션(createConnection) 대신 커넥션 풀 사용
// - 단일 커넥션은 서버 시작 시 한 번만 연결하고 끊기면 재연결하지 않음
//   → MySQL 파드가 늦게 뜨거나 재시작되면 로그인/가족 기능이 계속 실패함
// - 풀은 쿼리할 때마다 살아 있는 커넥션을 가져오고, 끊긴 커넥션은 새로 만듦
// - 사용하는 쪽 코드(db.query(sql, params, callback))는 그대로 동작
const db = mysql.createPool({
  host: process.env.DB_HOST?.trim() || "localhost",
  user: process.env.DB_USER?.trim() || "root",
  password: process.env.DB_PASSWORD || "1234",
  database: process.env.DB_NAME?.trim() || "PillMate_2026",
  port: Number(process.env.DB_PORT || 3306),
  waitForConnections: true,
  connectionLimit: 5,
  enableKeepAlive: true,
});

db.getConnection((err, conn) => {
  if (err) {
    console.log("DB 연결 실패 (DB가 준비되면 이후 요청부터 자동으로 다시 연결됨)");
    console.log(err.message);
  } else {
    console.log("DB 연결 성공");
    conn.release();
  }
});

module.exports = db;
