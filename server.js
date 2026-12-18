import express from 'express'
import session from 'express-session'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import bcrypt from 'bcryptjs';
import { User, Room, Request } from './db.js'
const __dirname = dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = 3000

app.use(express.urlencoded({ extended: true }))

app.use(express.static(join(__dirname, 'public')))

app.set('view engine', 'ejs')
app.set('views', join(__dirname, 'views'))
app.use(express.static('public'))

app.use(
  session({
    secret: "conf2027-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 2,
      httpOnly: true,
      sameSite: "lax",
    },
  }),
);


app.use((req, res, next) => {
  res.locals.session = req.session;
  next();
});


const INACTIVITY_LIMIT = 20 * 60 * 1000;

app.use((req, res, next) => {
  if (req.session && req.session.userId) {
    const now = Date.now();

    if (
      req.session.lastActivity &&
      now - req.session.lastActivity > INACTIVITY_LIMIT
    ) {
      return req.session.destroy(() => {
        res.redirect("/login");
      });
    }

    req.session.lastActivity = now;
  }
  next();
});


const RULES = [
  { field: "login", test: (v) => /^[A-Za-z0-9]{6,}$/.test(v), msg: "Логин: латиница+цифры, минимум 6 символов" },
  { field: "password", test: (v) => v && v.length >= 8, msg: "Пароль: минимум 8 символов" },
  { field: "fio", test: (v) => /^[А-Яа-яЁё\s]+$/.test(v), msg: "ФИО: только кириллица и пробелы" },
  { field: "phone", test: (v) => /^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(v), msg: "Телефон: формат 8(ХХХ)ХХХ-ХХ-ХХ" },
  { field: "email", test: (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), msg: "Email: некорректный формат" },
];

const requireAuth = (req, res, next) =>
  req.session.userId ? next() : res.redirect("/login");

const requireAdmin = (req, res, next) =>
  req.session.login === "Conf2027" ? next() : res.redirect("/login");

const validate = (data) =>
  RULES.filter(({ field, test }) => !test((data[field] || "").trim())).map(
    (r) => r.msg,
  );


app.get('/', (req, res) => {
  res.send('Конференции.РФ')
})


app.get('/about', (req, res) => {
  res.send('<h1>О портале</h1><p>Конференции.РФ</p>')
})

app.get('/contact', (req, res) => {
  res.send('Контакты: admin@conf.ru')
})


app.get('/help', (req, res) => {
  res.send('think about man admin@conf.ru')
})

app.get('/rooms', (req, res) => {
  const rooms = Room.findAll()
  res.render('rooms', { rooms })
})

app.get('/register', (req, res) => {
  res.render('auth', { mode: 'register', form: {}, errors: [] })
})


app.post('/register', (req, res) => {
  const errors = validate(req.body)
  if (User.findByLogin(req.body.login)) {
    errors.push('Логин уже занят')
  }
  if (errors.length) return res.render('auth', { mode: 'register', form: req.body, errors })
  User.create(req.body)
  req.session.flash = {
    type: 'success',
    text: 'Регистрация успешна. Войдите.'
  }
  res.redirect('/login')
})


app.get('/dashboard', requireAuth, (req, res) => {
  const requests = Request.findByUser(req.session.userId)
  res.render('requests_list', { isAdmin: false, requests })
})


app.get('/create', requireAuth, (req, res) => {
  const rooms = Room.findAll()
  res.render('create_request', { rooms, errors: [] })
})

app.post('/create', requireAuth, (req, res) => {
  const { room_id, date_start, payment } = req.body
  if (!room_id || !date_start || !payment) {
    const rooms = Room.findAll()
    return res.render('create_request', {
      rooms,
      errors: ['Все поля обязательны для заполнения']
    })
  }
  Request.create({
    userId: req.session.userId,
    roomId: room_id,
    dateStart: date_start,
    payment: payment
  })
  res.redirect('/dashboard')
})


app.get('/admin', requireAdmin, (req, res) => {
  const requests = Request.findAllDetailed()
  res.render('requests_list', { isAdmin: true, requests })
})

app.post('/admin', requireAdmin, (req, res) => {
  Request.updateStatus(req.body.id, req.body.status)
  res.redirect('/admin')
})



app.get('/rooms/type/:type', (req, res) => {
  const rooms = Room.findAll().filter(r => r.type === req.params.type)
  res.render('rooms', { rooms })
})

app.get('/login', (req, res) => {
  res.render('login', { title: 'Вход в систему' })
})

app.post("/login", (req, res) => {
  const user = User.findByLogin(req.body.login);

  if (user && bcrypt.compareSync(req.body.password, user.password)) {
    req.session.userId = user.id;
    req.session.fio = user.fio;
    req.session.login = user.login;
    req.session.lastActivity = Date.now(); // ← установить время входа

    return res.redirect(user.login === "Conf2027" ? "/admin" : "/dashboard");
  }

  res.render("auth", {
    mode: "login",
    error: "Неверный логин или пароль",
    flash: null,
  });
});

app.all("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

app.listen(PORT, () => {
  console.log(`Сервер: http://localhost:${PORT}`)
})