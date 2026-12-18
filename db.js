import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new Database(join(__dirname, 'conf.db'));
db.pragma('foreign_keys = ON')

//  users
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    fio TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Хэширование пароля
const hash = (password) => bcrypt.hashSync(password, 10);

// Наполнить БД тестовыми данными, если таблица пуста
const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;

if (count === 0) {
  const stmt = db.prepare(`
    INSERT INTO users (login, password, fio, phone, email)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Обычные пользователи
  stmt.run('ivan', hash('demo'), 'Иванов Иван', '8(999)123-45-67', 'ivan@example.com');
  stmt.run('petr', hash('demo'), 'Петров Пётр', '8(999)123-45-68', 'petr@example.com');
  stmt.run('anna', hash('demo'), 'Анна Сидорова', '8(999)123-45-69', 'anna@example.com');
  stmt.run('Conf2027', hash('Demo77'), 'Администратор', '8(999)000-00-00', 'admin@conf.ru'); // admin lox!

  console.log('Тестовые пользователи добавлены');
}


//rooms
db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    capacity INTEGER NOT NULL
  );
`)

// Наполнить rooms, если пусто
const roomsCount = db.prepare('SELECT COUNT(*) AS c FROM rooms').get().c

if (roomsCount === 0) {
  const stmtRoom = db.prepare(`
    INSERT INTO rooms (name, type, capacity)
    VALUES (?, ?, ?)
  `)
  stmtRoom.run('Аудитория №1', 'Аудитория', 100)
  stmtRoom.run('Аудитория №2', 'Аудитория', 50)
  stmtRoom.run('Коворкинг «Точка»', 'Коворкинг', 20)
  stmtRoom.run('Кинозал «Октябрь»', 'Кинозал', 80)
  console.log('Тестовые комнаты добавлены')
}



//requests tak nazivaemie
db.exec(`
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    room_id INTEGER NOT NULL,
    date_start TEXT NOT NULL,
    payment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Новая',
    review TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT
  );
`)

// Наполнить requests, если пусто
const requestsCount = db.prepare('SELECT COUNT(*) AS c FROM requests').get().c

if (requestsCount === 0) {
  const stmtRequest = db.prepare(`
    INSERT INTO requests (user_id, room_id, date_start, payment)
    VALUES (?, ?, ?, ?)
  `)
  stmtRequest.run(1, 1, '2027-03-15', 'При очном посещении')
  stmtRequest.run(1, 3, '2027-03-20', 'Перевод по СБП')
  stmtRequest.run(2, 4, '2027-04-01', 'При очном посещении')
  console.log('Тестовые заявки добавлены')
}




//reviews
db.exec(`
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE
  );
`);


const reviewsCount = db.prepare(
  'SELECT COUNT(*) AS c FROM reviews'
).get().c;


if (reviewsCount === 0) {
  const stmtReview = db.prepare(`
    INSERT INTO reviews (request_id, rating, comment)
    VALUES (?, ?, ?)
  `);

  stmtReview.run(1, 5, 'Отличная аудитория, всё понравилось!');
  stmtReview.run(2, 4, 'Хорошее помещение, всё было удобно.');
  stmtReview.run(3, 5, 'Всё прошло отлично, спасибо!');

  console.log('Тестовые отзывы добавлены');
}

// join
const reviews = db.prepare(`
  SELECT
    r.id,
    r.date_start,
    u.fio AS user_fio,
    rm.name AS room_name,
    rv.rating,
    rv.comment
  FROM requests r
  JOIN users u ON u.id = r.user_id
  JOIN rooms rm ON rm.id = r.room_id
  JOIN reviews rv ON rv.request_id = r.id
`).all();


console.log('Отзывы:');
console.log(reviews);




class UserModel {
  constructor() {
    this.table = 'users'
  }

  create({ login, password, fio, phone, email }) {
  const hash = bcrypt.hashSync(password, 10);
  const r = db.prepare(`
    INSERT INTO ${this.table} (login, password, fio, phone, email)
    VALUES (?, ?, ?, ?, ?)
  `).run(login.trim(), hash, fio.trim(), phone.trim(), email.trim());
  return this.findById(r.lastInsertRowid);
}

  findById(id) {
    return db.prepare(`SELECT * FROM ${this.table} WHERE id = ?`).get(id)
  }

  findByLogin(login) {
    return db.prepare(`SELECT * FROM ${this.table} WHERE login = ?`).get(login)
  }

  findAll() {
    return db.prepare(`SELECT * FROM ${this.table}`).all()
  }

  count() {
    const result = db.prepare(`SELECT COUNT(*) AS count FROM ${this.table}`).get()
    return result ? result.count : 0
  }

  exists(login) {
    const user = db.prepare(`SELECT 1 FROM ${this.table} WHERE login = ?`).get(login)
    return !!user
  }
}



class RoomModel {
  constructor() {
    this.table = 'rooms'
  }

  findAll() {
    return db.prepare(`SELECT * FROM ${this.table}`).all()
  }

  findById(id) {
    return db.prepare(`SELECT * FROM ${this.table} WHERE id = ?`).get(id)
  }

  findByType(type) {
    return db.prepare(`SELECT * FROM ${this.table} WHERE type = ?`).get(type)
  }

  count() {
    const result = db.prepare(`SELECT COUNT(*) AS count FROM ${this.table}`).get()
    return result ? result.count : 0
  }
}


class RequestModel {
  constructor() {
    this.table = 'requests'
  }

  findById(id) {
    return db.prepare(`SELECT * FROM ${this.table} WHERE id = ?`).get(id)
  }

  findByUser(userId) {
    return db
      .prepare(
        `
        SELECT r.*, rm.name AS room_name, rm.type AS room_type
        FROM ${this.table} r
        JOIN rooms rm ON rm.id = r.room_id
        WHERE r.user_id = ?
        ORDER BY r.id DESC
      `
      )
      .all(userId)
  }

  findAllDetailed() {
    return db
      .prepare(
        `
        SELECT r.*, u.fio AS user_fio, u.login AS user_login,
               rm.name AS room_name, rm.type AS room_type
        FROM ${this.table} r
        JOIN users u ON u.id = r.user_id
        JOIN rooms rm ON rm.id = r.room_id
        ORDER BY r.id DESC
      `
      )
      .all()
  }

  count() {
    const result = db.prepare(`SELECT COUNT(*) AS count FROM ${this.table}`).get()
    return result ? result.count : 0
  }

  updateStatus(id, status) {
    return db.prepare(`UPDATE ${this.table} SET status = ? WHERE id = ?`).run(status, id)
  }

  create({ userId, roomId, dateStart, payment }) {
    const r = db
      .prepare(
        `
        INSERT INTO ${this.table} (user_id, room_id, date_start, payment)
        VALUES (?, ?, ?, ?)
      `
      )
      .run(userId, roomId, dateStart, payment)
    return this.findById(r.lastInsertRowid)
  }
}




export const User = new UserModel()
export const Room = new RoomModel()
export const Request = new RequestModel()

export default db;