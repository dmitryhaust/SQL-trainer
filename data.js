const BYSTROEDA_SEED = `
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    created_at TEXT
);

CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    status TEXT NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    comment TEXT,
    is_express INTEGER NOT NULL,
    created_at TEXT
);

CREATE TABLE order_items (
    id INTEGER PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    product_id INTEGER REFERENCES products(id),
    quantity INTEGER NOT NULL,
    price_at_purchase NUMERIC(10, 2) NOT NULL
);

CREATE TABLE payments (
    id INTEGER PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    status TEXT NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    method TEXT NOT NULL
);

INSERT INTO users (id, name, phone, created_at) VALUES
(1, 'Иван Петров', '+79991112233', '2026-11-01 10:00:00'),
(2, 'Анна Смирнова', '+79992223344', '2026-11-05 14:20:00'),
(3, 'Дмитрий Волков', '+79993334455', '2026-11-10 09:15:00'),
(4, 'Елена Соколова', '+79994445566', '2026-11-12 18:40:00');

INSERT INTO products (id, title, price) VALUES
(10, 'Молоко 3.2% 1л', 95.00),
(11, 'Сыр Российский 200г', 240.00),
(12, 'Сыр Моцарелла мини', 310.00),
(13, 'Хлеб Бородинский', 65.00),
(14, 'Кофе зерновой 250г', 690.00),
(15, 'Сырок глазированный', 55.00);

INSERT INTO orders (id, user_id, status, total_amount, comment, is_express, created_at) VALUES
(101, 1, 'delivered', 1250.00, 'Домофон 101', 1, '2026-12-01 12:00:00'),
(102, 2, 'paid', 1890.00, NULL, 1, '2026-12-02 13:10:00'),
(103, 1, 'cancelled', 600.00, 'Передумал', 0, '2026-12-02 15:00:00'),
(104, 3, 'delivering', 2450.00, 'Оставить у двери', 1, '2026-12-03 10:05:00'),
(105, 2, 'delivered', 3400.00, NULL, 0, '2026-12-03 19:20:00'),
(106, 3, 'paid', 950.00, NULL, 0, '2026-12-04 11:30:00'),
(107, 1, 'delivered', 2990.00, 'Позвонить за 5 минут', 1, '2026-12-04 16:45:00'),
(108, 3, 'created', 1500.00, NULL, 0, '2026-12-05 09:00:00');

INSERT INTO order_items (id, order_id, product_id, quantity, price_at_purchase) VALUES
(1, 101, 10, 2, 95.00),
(2, 101, 14, 1, 690.00),
(3, 102, 11, 3, 240.00),
(4, 104, 12, 2, 310.00),
(5, 105, 14, 4, 690.00),
(6, 107, 11, 5, 240.00);

INSERT INTO payments (id, order_id, status, amount, method) VALUES
(1, 101, 'succeeded', 1250.00, 'card'),
(2, 102, 'succeeded', 1890.00, 'sbp'),
(3, 103, 'refunded', 600.00, 'card'),
(4, 104, 'succeeded', 2450.00, 'card'),
(5, 105, 'succeeded', 3400.00, 'sbp'),
(6, 107, 'succeeded', 2990.00, 'card');
`;

const TOPIC_MODULES = [
  // ================= НЕДЕЛЯ 2 =================
  {
    topicId: 'w2_in_between',
    weekKey: 'w2',
    weekLabel: 'Неделя 2',
    topicTitle: 'Тема 2.1 · Списки IN и диапазоны BETWEEN',
    briefSummary: 'IN проверяет совпадение со списком значений (заменяет пачку OR). BETWEEN проверяет попадание в диапазон ОТ и ДО включительно. С NOT оба оператора работают наоборот.',
    briefSyntax: "SELECT id, amount\nFROM payments\nWHERE method IN ('card', 'sbp')\n  AND amount BETWEEN 1000 AND 3000;",
    briefTrap: 'Ловушка: BETWEEN 3000 AND 1000 всегда вернет 0 строк — сначала пишется меньшая граница.',
    tasks: [
      {
        id: 'w2_t1',
        title: 'Заказы в работе со средним чеком',
        desc: "Достаньте id и total_amount из таблицы orders для заказов со статусом 'paid' или 'delivering', у которых сумма от 1000 до 3000 рублей включительно.",
        hint: "WHERE status IN ('paid', 'delivering') AND total_amount BETWEEN 1000 AND 3000;",
        solution: "SELECT id, total_amount FROM orders WHERE status IN ('paid', 'delivering') AND total_amount BETWEEN 1000 AND 3000;"
      },
      {
        id: 'w2_t2',
        title: 'Товары бюджетного сегмента',
        desc: "Из таблицы products выведите все столбцы (*) для товаров, цена (price) которых находится в диапазоне от 50 до 250 рублей включительно.",
        hint: "Используйте SELECT * FROM products WHERE price BETWEEN 50 AND 250;",
        solution: "SELECT * FROM products WHERE price BETWEEN 50 AND 250;"
      },
      {
        id: 'w2_t3',
        title: 'Активные заказы без отмен и черновиков',
        desc: "Из таблицы orders выведите id, user_id и status для всех заказов, кроме статусов 'cancelled' и 'created' (используйте NOT IN).",
        hint: "WHERE status NOT IN ('cancelled', 'created');",
        solution: "SELECT id, user_id, status FROM orders WHERE status NOT IN ('cancelled', 'created');"
      }
    ]
  },
  {
    topicId: 'w2_null',
    weekKey: 'w2',
    weekLabel: 'Неделя 2',
    topicTitle: 'Тема 2.2 · Проверка пустоты IS NULL и IS NOT NULL',
    briefSummary: 'NULL в базе означает отсутствие данных («неизвестно»). Обычные знаки = и != с NULL не работают — для проверки пустых ячеек используют только IS NULL и IS NOT NULL.',
    briefSyntax: "SELECT id, name\nFROM users\nWHERE created_at IS NOT NULL;",
    briefTrap: 'Ловушка: WHERE comment = NULL никогда не выдаст ошибку, но всегда вернет пустую таблицу.',
    tasks: [
      {
        id: 'w2_t4',
        title: 'Заказы без комментария курьеру',
        desc: "Выведите все столбцы (*) из таблицы orders для заказов, в которых покупатель не оставил комментарий (поле comment не заполнено).",
        hint: "SELECT * FROM orders WHERE comment IS NULL;",
        solution: "SELECT * FROM orders WHERE comment IS NULL;"
      },
      {
        id: 'w2_t5',
        title: 'Экспресс-заказы с особыми пожеланиями',
        desc: "Выведите id, total_amount и comment из таблицы orders для экспресс-заказов (is_express = 1), в которых комментарий заполнен (не пустой).",
        hint: "WHERE is_express = 1 AND comment IS NOT NULL;",
        solution: "SELECT id, total_amount, comment FROM orders WHERE is_express = 1 AND comment IS NOT NULL;"
      },
      {
        id: 'w2_t6',
        title: 'Обычная доставка без комментария',
        desc: "Найдите id и status заказов из orders, где доставка обычная (is_express = 0) и комментарий при этом отсутствует.",
        hint: "WHERE is_express = 0 AND comment IS NULL;",
        solution: "SELECT id, status FROM orders WHERE is_express = 0 AND comment IS NULL;"
      }
    ]
  },
  {
    topicId: 'w2_like',
    weekKey: 'w2',
    weekLabel: 'Неделя 2',
    topicTitle: 'Тема 2.3 · Поиск по шаблону текста LIKE',
    briefSummary: 'LIKE ищет совпадение по маске строки. Знак % заменяет любое количество символов (от 0 и больше), а символ _ заменяет ровно один любой символ.',
    briefSyntax: "SELECT id, name, phone\nFROM users\nWHERE phone LIKE '+7999%';",
    briefTrap: 'Ловушка: в SQLite оператор LIKE для кириллицы учитывает регистр букв («Сыр» и «сыр» — разные строки).',
    tasks: [
      {
        id: 'w2_t7',
        title: 'Сырная полка каталога',
        desc: "Найдите в таблице products все товары (id, title, price), в названии которых встречается слово «Сыр» с большой буквы.",
        hint: "WHERE title LIKE '%Сыр%';",
        solution: "SELECT id, title, price FROM products WHERE title LIKE '%Сыр%';"
      },
      {
        id: 'w2_t8',
        title: 'Инструкции про дверь и домофон',
        desc: "Выведите id и comment из таблицы orders для заказов, где в комментарии есть слово «двер» или «Домофон».",
        hint: "WHERE comment LIKE '%двер%' OR comment LIKE '%Домофон%';",
        solution: "SELECT id, comment FROM orders WHERE comment LIKE '%двер%' OR comment LIKE '%Домофон%';"
      },
      {
        id: 'w2_t9',
        title: 'Товары с граммовкой в названии',
        desc: "Из таблицы products выведите title и price для товаров, название которых заканчивается на букву «г» (например, 200г, 250г).",
        hint: "Шаблон окончания строки выглядит как '%г'.",
        solution: "SELECT title, price FROM products WHERE title LIKE '%г';"
      }
    ]
  },
  {
    topicId: 'w2_order_limit',
    weekKey: 'w2',
    weekLabel: 'Неделя 2',
    topicTitle: 'Тема 2.4 · Уникальные DISTINCT, сортировка ORDER BY и LIMIT',
    briefSummary: 'DISTINCT убирает дубликаты строк. ORDER BY сортирует результат (ASC — по возрастанию, DESC — по убыванию). LIMIT обрезает вывод до первых N строк.',
    briefSyntax: "SELECT DISTINCT method\nFROM payments\nORDER BY method ASC\nLIMIT 5;",
    briefTrap: 'Ловушка: LIMIT всегда пишется в самом конце запроса — после WHERE и ORDER BY.',
    tasks: [
      {
        id: 'w2_t10',
        title: 'Все уникальные статусы заказов',
        desc: "Выведите список уникальных статусов (status) из таблицы orders без повторов, отсортированный по алфавиту (ASC).",
        hint: "SELECT DISTINCT status FROM orders ORDER BY status ASC;",
        solution: "SELECT DISTINCT status FROM orders ORDER BY status ASC;"
      },
      {
        id: 'w2_t11',
        title: 'Топ-3 самых дорогих доставленных заказа',
        desc: "Выведите 3 самых дорогих выполненных заказа (status = 'delivered') из таблицы orders (все столбцы, от самого дорогого к дешевому).",
        hint: "WHERE status = 'delivered' ORDER BY total_amount DESC LIMIT 3;",
        solution: "SELECT * FROM orders WHERE status = 'delivered' ORDER BY total_amount DESC LIMIT 3;"
      },
      {
        id: 'w2_t12',
        title: 'Два самых доступных товара',
        desc: "Из таблицы products выведите title и price двух самых дешевых товаров (от меньшей цены к большей).",
        hint: "ORDER BY price ASC LIMIT 2;",
        solution: "SELECT title, price FROM products ORDER BY price ASC LIMIT 2;"
      }
    ]
  },

  // ================= НЕДЕЛЯ 3 =================
  {
    topicId: 'w3_aggregates',
    weekKey: 'w3',
    weekLabel: 'Неделя 3',
    topicTitle: 'Тема 3.1 · Агрегатные функции COUNT, SUM, AVG, MIN, MAX',
    briefSummary: 'Агрегатные функции схлопывают множество строк в одно итоговое число. COUNT(*) считает все строки, COUNT(col) — только непустые значения, COUNT(DISTINCT col) — уникальные.',
    briefSyntax: "SELECT COUNT(*) AS tx_cnt,\n       SUM(amount) AS total_paid,\n       AVG(amount) AS avg_tx\nFROM payments\nWHERE status = 'succeeded';",
    briefTrap: 'Ловушка: AVG() и COUNT(столбец) игнорируют ячейки с NULL при расчете.',
    tasks: [
      {
        id: 'w3_t1',
        title: 'Итоги по доставленным заказам',
        desc: "Для выполненных заказов (status = 'delivered') в orders посчитайте в одном запросе: количество (delivered_count), общую выручку (total_revenue) и максимальный чек (max_order).",
        hint: "SELECT COUNT(*) AS delivered_count, SUM(total_amount) AS total_revenue, MAX(total_amount) AS max_order FROM orders WHERE status = 'delivered';",
        solution: "SELECT COUNT(*) AS delivered_count, SUM(total_amount) AS total_revenue, MAX(total_amount) AS max_order FROM orders WHERE status = 'delivered';"
      },
      {
        id: 'w3_t2',
        title: 'Статистика заполненности комментариев',
        desc: "По всей таблице orders посчитайте общее число заказов (all_orders), число заказов с комментарием (with_comment) и число уникальных покупателей (unique_buyers).",
        hint: "Используйте COUNT(*), COUNT(comment) и COUNT(DISTINCT user_id).",
        solution: "SELECT COUNT(*) AS all_orders, COUNT(comment) AS with_comment, COUNT(DISTINCT user_id) AS unique_buyers FROM orders;"
      },
      {
        id: 'w3_t3',
        title: 'Разброс цен в каталоге',
        desc: "По таблице products найдите минимальную цену (min_price), максимальную цену (max_price) и среднюю цену товара (avg_price).",
        hint: "SELECT MIN(price) AS min_price, MAX(price) AS max_price, AVG(price) AS avg_price FROM products;",
        solution: "SELECT MIN(price) AS min_price, MAX(price) AS max_price, AVG(price) AS avg_price FROM products;"
      }
    ]
  },
  {
    topicId: 'w3_groupby',
    weekKey: 'w3',
    weekLabel: 'Неделя 3',
    topicTitle: 'Тема 3.2 · Группировка GROUP BY и фильтр групп HAVING',
    briefSummary: 'GROUP BY делит строки на кучки по одинаковым значениям и считает агрегаты внутри каждой кучки. WHERE отсекает строки ДО группировки, а HAVING — уже посчитанные группы ПОСЛЕ.',
    briefSyntax: "SELECT method,\n       COUNT(*) AS cnt,\n       SUM(amount) AS total\nFROM payments\nWHERE status = 'succeeded'\nGROUP BY method\nHAVING SUM(amount) > 3000;",
    briefTrap: 'Ловушка: каждый столбец в SELECT должен быть либо внутри COUNT/SUM/AVG, либо перечислен в GROUP BY.',
    tasks: [
      {
        id: 'w3_t4',
        title: 'Выручка по статусам заказов',
        desc: "Посчитайте для каждого статуса заказа в orders количество заказов (orders_cnt) и общую сумму (total_sum), оставив только статусы с общей суммой строго больше 2000 рублей.",
        hint: "GROUP BY status HAVING SUM(total_amount) > 2000;",
        solution: "SELECT status, COUNT(*) AS orders_cnt, SUM(total_amount) AS total_sum FROM orders GROUP BY status HAVING SUM(total_amount) > 2000;"
      },
      {
        id: 'w3_t5',
        title: 'Активность покупателей по заказам',
        desc: "По таблице orders для каждого user_id посчитайте количество заказов (orders_cnt) и сумму трат (spent_sum). Оставьте только тех клиентов, у которых больше 2 заказов.",
        hint: "GROUP BY user_id HAVING COUNT(*) > 2;",
        solution: "SELECT user_id, COUNT(*) AS orders_cnt, SUM(total_amount) AS spent_sum FROM orders GROUP BY user_id HAVING COUNT(*) > 2;"
      },
      {
        id: 'w3_t6',
        title: 'Сравнение экспресс и обычной доставки',
        desc: "Сгруппируйте таблицу orders по флагу is_express. Выведите is_express, количество заказов (cnt) и средний чек (avg_check), отсортировав по is_express DESC.",
        hint: "SELECT is_express, COUNT(*) AS cnt, AVG(total_amount) AS avg_check FROM orders GROUP BY is_express ORDER BY is_express DESC;",
        solution: "SELECT is_express, COUNT(*) AS cnt, AVG(total_amount) AS avg_check FROM orders GROUP BY is_express ORDER BY is_express DESC;"
      },
      {
        id: 'w3_t7',
        title: 'Успешные платежи по методам оплаты',
        desc: "В таблице payments отфильтруйте только успешные оплаты (status = 'succeeded'), сгруппируйте по method и выведите method, число транзакций (tx_cnt) и сумму (paid_sum).",
        hint: "Сначала WHERE status = 'succeeded', затем GROUP BY method.",
        solution: "SELECT method, COUNT(*) AS tx_cnt, SUM(amount) AS paid_sum FROM payments WHERE status = 'succeeded' GROUP BY method;"
      }
    ]
  },
  {
    topicId: 'w3_case',
    weekKey: 'w3',
    weekLabel: 'Неделя 3',
    topicTitle: 'Тема 3.3 · Условия CASE WHEN и расчет долей',
    briefSummary: 'Конструкция CASE WHEN условие THEN 1 ELSE 0 END работает как «Если — То» прямо внутри SELECT. В связке с SUM() она позволяет считать количество и процент нужных событий за один проход.',
    briefSyntax: "SELECT\n  COUNT(*) AS total,\n  SUM(CASE WHEN method = 'sbp' THEN 1 ELSE 0 END) AS sbp_cnt,\n  ROUND(SUM(CASE WHEN method = 'sbp' THEN 100.0 ELSE 0 END) / COUNT(*), 1) AS sbp_pct\nFROM payments;",
    briefTrap: 'Ловушка: в SQLite деление целых чисел (1 / 8) дает 0. Всегда умножайте числитель на 100.0, а не на 100.',
    tasks: [
      {
        id: 'w3_t8',
        title: 'Сегментация заказов по размеру чека',
        desc: "Для каждого заказа из orders выведите id, total_amount и расчетный столбец check_tier: 'Крупный' если total_amount >= 2000, иначе 'Обычный'.",
        hint: "CASE WHEN total_amount >= 2000 THEN 'Крупный' ELSE 'Обычный' END AS check_tier",
        solution: "SELECT id, total_amount, CASE WHEN total_amount >= 2000 THEN 'Крупный' ELSE 'Обычный' END AS check_tier FROM orders;"
      },
      {
        id: 'w3_t9',
        title: 'Процент отмененных заказов (CR в отмену)',
        desc: "По таблице orders посчитайте общее число заказов (total_orders), число отмененных (cancelled_orders, status = 'cancelled') и долю отмен в процентах (cancel_rate_pct), округленную до 1 знака через ROUND(..., 1).",
        hint: "ROUND(SUM(CASE WHEN status = 'cancelled' THEN 100.0 ELSE 0 END) / COUNT(*), 1) AS cancel_rate_pct",
        solution: "SELECT COUNT(*) AS total_orders, SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders, ROUND(SUM(CASE WHEN status = 'cancelled' THEN 100.0 ELSE 0 END) / COUNT(*), 1) AS cancel_rate_pct FROM orders;"
      },
      {
        id: 'w3_t10',
        title: 'Выручка: Экспресс против Обычной доставки',
        desc: "Одним запросом по таблице orders посчитайте сумму выручки только по экспресс-заказам (express_sum, где is_express = 1) и сумму по обычным заказам (regular_sum, где is_express = 0).",
        hint: "SUM(CASE WHEN is_express = 1 THEN total_amount ELSE 0 END) AS express_sum",
        solution: "SELECT SUM(CASE WHEN is_express = 1 THEN total_amount ELSE 0 END) AS express_sum, SUM(CASE WHEN is_express = 0 THEN total_amount ELSE 0 END) AS regular_sum FROM orders;"
      }
    ]
  },

  // ================= НЕДЕЛЯ 4 =================
  {
    topicId: 'w4_inner',
    weekKey: 'w4',
    weekLabel: 'Неделя 4',
    topicTitle: 'Тема 4.1 · Склейка таблиц INNER JOIN',
    briefSummary: 'INNER JOIN склеивает две таблицы по связке Primary Key = Foreign Key и оставляет только те строки, у которых нашлась пара в обеих таблицах.',
    briefSyntax: "SELECT o.id AS order_id, p.amount, p.method\nFROM orders o\nINNER JOIN payments p ON o.id = p.order_id\nWHERE p.status = 'succeeded';",
    briefTrap: 'Ловушка: всегда указывайте алиас таблицы перед одинаковыми именами столбцов (o.id и u.id), иначе СУБД выдаст ошибку ambiguous column.',
    tasks: [
      {
        id: 'w4_t1',
        title: 'Заказы с именами покупателей',
        desc: "Склейте таблицы orders (алиас o) и users (алиас u). Выведите номер заказа (o.id), имя покупателя (u.name), статус (o.status) и сумму (o.total_amount), отсортировав по o.id ASC.",
        hint: "FROM orders o INNER JOIN users u ON o.user_id = u.id ORDER BY o.id ASC;",
        solution: "SELECT o.id, u.name, o.status, o.total_amount FROM orders o INNER JOIN users u ON o.user_id = u.id ORDER BY o.id ASC;"
      },
      {
        id: 'w4_t2',
        title: 'Состав чека с названиями товаров',
        desc: "Склейте order_items (oi) и products (p). Выведите oi.order_id, p.title, oi.quantity и стоимость позиции (oi.quantity * oi.price_at_purchase AS line_total), отсортировав по oi.id ASC.",
        hint: "FROM order_items oi INNER JOIN products p ON oi.product_id = p.id",
        solution: "SELECT oi.order_id, p.title, oi.quantity, oi.quantity * oi.price_at_purchase AS line_total FROM order_items oi INNER JOIN products p ON oi.product_id = p.id ORDER BY oi.id ASC;"
      },
      {
        id: 'w4_t3',
        title: 'Успешные платежи по СБП с данными заказа',
        desc: "Склейте payments (p) и orders (o). Оставьте только платежи со статусом 'succeeded' и методом 'sbp'. Выведите p.id AS payment_id, o.id AS order_id, o.status и p.amount.",
        hint: "ON p.order_id = o.id WHERE p.status = 'succeeded' AND p.method = 'sbp'",
        solution: "SELECT p.id AS payment_id, o.id AS order_id, o.status, p.amount FROM payments p INNER JOIN orders o ON p.order_id = o.id WHERE p.status = 'succeeded' AND p.method = 'sbp';"
      }
    ]
  },
  {
    topicId: 'w4_left_null',
    weekKey: 'w4',
    weekLabel: 'Неделя 4',
    topicTitle: 'Тема 4.2 · LEFT JOIN и поиск записей без пары (IS NULL)',
    briefSummary: 'LEFT JOIN берет ВСЕ строки из левой таблицы и подтягивает совпадения из правой. Если пары в правой таблице нет, ее столбцы заполняются NULL — на этом строится поиск «потеряшек».',
    briefSyntax: "SELECT o.id AS order_id, o.status\nFROM orders o\nLEFT JOIN payments p ON o.id = p.order_id\nWHERE p.id IS NULL;",
    briefTrap: 'Ловушка: если написать условие на правую таблицу в WHERE (кроме IS NULL), LEFT JOIN незаметно превратится в INNER JOIN.',
    tasks: [
      {
        id: 'w4_t4',
        title: 'Покупатели без единого заказа',
        desc: "Найдите имена (name) и телефоны (phone) пользователей из таблицы users, которые еще не оформили ни одного заказа в orders.",
        hint: "FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.id IS NULL;",
        solution: "SELECT u.name, u.phone FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.id IS NULL;"
      },
      {
        id: 'w4_t5',
        title: 'Неликвид: товары, которые ни разу не покупали',
        desc: "Из таблицы products выведите id и title товаров, которые ни разу не встречались в таблице order_items.",
        hint: "FROM products p LEFT JOIN order_items oi ON p.id = oi.product_id WHERE oi.id IS NULL;",
        solution: "SELECT p.id, p.title FROM products p LEFT JOIN order_items oi ON p.id = oi.product_id WHERE oi.id IS NULL;"
      },
      {
        id: 'w4_t6',
        title: 'Заказы без платежных транзакций',
        desc: "Найдите в таблице orders все заказы (id, status, total_amount), по которым еще нет ни одной записи в таблице payments.",
        hint: "FROM orders o LEFT JOIN payments p ON o.id = p.order_id WHERE p.id IS NULL;",
        solution: "SELECT o.id, o.status, o.total_amount FROM orders o LEFT JOIN payments p ON o.id = p.order_id WHERE p.id IS NULL;"
      }
    ]
  },
  {
    topicId: 'w4_multi_join',
    weekKey: 'w4',
    weekLabel: 'Неделя 4',
    topicTitle: 'Тема 4.3 · Мульти-склейка 3 таблиц и защита от размножения строк',
    briefSummary: 'При склейке «один ко многим» (1 заказ -> 3 позиции в order_items) строки заказа дублируются. Нельзя суммировать o.total_amount после присоединения order_items — суммируют только позиции чека.',
    briefSyntax: "SELECT u.name, COUNT(DISTINCT o.id) AS orders_cnt\nFROM users u\nLEFT JOIN orders o ON u.id = o.user_id\nGROUP BY u.id, u.name;",
    briefTrap: 'Ловушка: COUNT(*) после LEFT JOIN считает за 1 даже пользователя без заказов (строку с NULL). Всегда считайте COUNT(o.id).',
    tasks: [
      {
        id: 'w4_t7',
        title: 'Детализация покупок: Кто и что купил',
        desc: "Склейте users (u), orders (o), order_items (oi) и products (p). Выведите u.name, o.id AS order_id, p.title и oi.quantity, отсортировав по o.id ASC, oi.id ASC.",
        hint: "Последовательно соедините 4 таблицы через INNER JOIN по цепочке u -> o -> oi -> p.",
        solution: "SELECT u.name, o.id AS order_id, p.title, oi.quantity FROM users u INNER JOIN orders o ON u.id = o.user_id INNER JOIN order_items oi ON o.id = oi.order_id INNER JOIN products p ON oi.product_id = p.id ORDER BY o.id ASC, oi.id ASC;"
      },
      {
        id: 'w4_t8',
        title: 'Рейтинг товаров по проданным штукам',
        desc: "Склейте products (p) и order_items (oi). Для каждого товара посчитайте общее количество проданных штук (total_qty) и выручку по позициям (items_revenue = SUM(oi.quantity * oi.price_at_purchase)). Отсортируйте по total_qty DESC.",
        hint: "GROUP BY p.id, p.title ORDER BY total_qty DESC;",
        solution: "SELECT p.title, SUM(oi.quantity) AS total_qty, SUM(oi.quantity * oi.price_at_purchase) AS items_revenue FROM products p INNER JOIN order_items oi ON p.id = oi.product_id GROUP BY p.id, p.title ORDER BY total_qty DESC;"
      },
      {
        id: 'w4_t9',
        title: 'Все клиенты и их реальное число заказов',
        desc: "Выведите всех покупателей из users (u.name) и количество их заказов (orders_cnt) так, чтобы у Елены Соколовой отобразился 0. Отсортируйте по orders_cnt DESC, u.id ASC.",
        hint: "Используйте LEFT JOIN orders o ON u.id = o.user_id и COUNT(o.id) вместо COUNT(*).",
        solution: "SELECT u.name, COUNT(o.id) AS orders_cnt FROM users u LEFT JOIN orders o ON u.id = o.user_id GROUP BY u.id, u.name ORDER BY orders_cnt DESC, u.id ASC;"
      }
    ]
  },

  // ================= НЕДЕЛЯ 5 =================
  {
    topicId: 'w5_union',
    weekKey: 'w5',
    weekLabel: 'Неделя 5',
    topicTitle: 'Тема 5.1 · Объединение выборок UNION и UNION ALL',
    briefSummary: 'UNION склеивает результаты двух запросов друг под другом и удаляет дубликаты. UNION ALL просто склеивает таблицы без сортировки и удаления дублей — он работает быстрее.',
    briefSyntax: "SELECT id, 'order' AS entity_type, total_amount AS amount FROM orders\nUNION ALL\nSELECT id, 'payment' AS entity_type, amount FROM payments;",
    briefTrap: 'Ловушка: в обоих запросах должно быть строго одинаковое количество столбцов и совместимые типы данных.',
    tasks: [
      {
        id: 'w5_t1',
        title: 'Единая лента событий заказов и платежей',
        desc: "Объедините через UNION ALL список заказов (SELECT id, 'order' AS doc_type, status, total_amount AS amount FROM orders) и список платежей (SELECT id, 'payment' AS doc_type, status, amount FROM payments).",
        hint: "Используйте UNION ALL между двумя SELECT с одинаковым набором из 4 столбцов.",
        solution: "SELECT id, 'order' AS doc_type, status, total_amount AS amount FROM orders UNION ALL SELECT id, 'payment' AS doc_type, status, amount FROM payments;"
      },
      {
        id: 'w5_t2',
        title: 'Единый справочник всех статусов системы',
        desc: "Соберите через UNION (без дублей) список всех уникальных статусов из таблицы orders и таблицы payments в один столбец status, отсортированный по алфавиту (ORDER BY status ASC).",
        hint: "SELECT status FROM orders UNION SELECT status FROM payments ORDER BY status ASC;",
        solution: "SELECT status FROM orders UNION SELECT status FROM payments ORDER BY status ASC;"
      },
      {
        id: 'w5_t3',
        title: 'Сводка по премиум-клиентам и крупным чекам',
        desc: "Объедините через UNION ALL имена покупателей (SELECT name AS label, 'Клиент' AS category FROM users WHERE id <= 2) и названия дорогих товаров (SELECT title AS label, 'Товар > 300' AS category FROM products WHERE price > 300).",
        hint: "Убедитесь, что алиасы столбцов в первом запросе называются label и category.",
        solution: "SELECT name AS label, 'Клиент' AS category FROM users WHERE id <= 2 UNION ALL SELECT title AS label, 'Товар > 300' AS category FROM products WHERE price > 300;"
      }
    ]
  },
  {
    topicId: 'w5_cte',
    weekKey: 'w5',
    weekLabel: 'Неделя 5',
    topicTitle: 'Тема 5.2 · Многошаговые запросы CTE (WITH ... AS)',
    briefSummary: 'CTE (Common Table Expression) — это временная именованная таблица, которая живет только во время выполнения одного запроса. Она позволяет разбить сложную логику на читаемые шаги сверху вниз.',
    briefSyntax: "WITH paid_orders AS (\n  SELECT user_id, SUM(total_amount) AS spent\n  FROM orders\n  WHERE status = 'delivered'\n  GROUP BY user_id\n)\nSELECT u.name, p.spent\nFROM users u\nJOIN paid_orders p ON u.id = p.user_id;",
    briefTrap: 'Ловушка: между закрывающей скобкой ) блока CTE и основным SELECT запятая НЕ ставится (запятая нужна только между двумя разными CTE).',
    tasks: [
      {
        id: 'w5_t4',
        title: 'Покупатели с выручкой выше среднего',
        desc: "Через CTE посчитайте общую сумму всех заказов каждого пользователя (user_id, user_total). В основном запросе выведите user_id и user_total только для тех, у кого user_total больше среднего чека по всей таблице orders.",
        hint: "В основном запросе сравните WHERE user_total > (SELECT AVG(total_amount) FROM orders).",
        solution: "WITH user_totals AS (SELECT user_id, SUM(total_amount) AS user_total FROM orders GROUP BY user_id) SELECT user_id, user_total FROM user_totals WHERE user_total > (SELECT AVG(total_amount) FROM orders);"
      },
      {
        id: 'w5_t5',
        title: 'Сверка суммы заказа и суммы позиций в чеке',
        desc: "В CTE посчитайте по order_items сумму позиций для каждого заказа (order_id, calc_sum = SUM(quantity * price_at_purchase)). В основном запросе склейте CTE с orders и выведите o.id, o.total_amount и c.calc_sum.",
        hint: "WITH items_calc AS (SELECT order_id, SUM(quantity * price_at_purchase) AS calc_sum FROM order_items GROUP BY order_id) SELECT o.id, o.total_amount, c.calc_sum FROM orders o INNER JOIN items_calc c ON o.id = c.order_id;",
        solution: "WITH items_calc AS (SELECT order_id, SUM(quantity * price_at_purchase) AS calc_sum FROM order_items GROUP BY order_id) SELECT o.id, o.total_amount, c.calc_sum FROM orders o INNER JOIN items_calc c ON o.id = c.order_id;"
      },
      {
        id: 'w5_t6',
        title: 'VIP-покупатели с именами',
        desc: "В CTE отберите user_id клиентов, у которых сумма доставленных заказов (status = 'delivered') превышает 3000 рублей. В основном запросе подтяните их имена из users (u.name, total_delivered).",
        hint: "Сгруппируйте orders с WHERE status = 'delivered' в CTE, затем сделайте INNER JOIN с users.",
        solution: "WITH vip AS (SELECT user_id, SUM(total_amount) AS total_delivered FROM orders WHERE status = 'delivered' GROUP BY user_id HAVING SUM(total_amount) > 3000) SELECT u.name, v.total_delivered FROM users u INNER JOIN vip v ON u.id = v.user_id;"
      }
    ]
  },
  {
    topicId: 'w5_window',
    weekKey: 'w5',
    weekLabel: 'Неделя 5',
    topicTitle: 'Тема 5.3 · Оконные функции ROW_NUMBER() OVER (...)',
    briefSummary: 'В отличие от GROUP BY, оконная функция не схлопывает строки, а дописывает расчет рядом с каждой строкой. PARTITION BY делит таблицу на окна, ORDER BY задает порядок нумерации внутри окна.',
    briefSyntax: "WITH ranked AS (\n  SELECT id, status, total_amount,\n         ROW_NUMBER() OVER (PARTITION BY status ORDER BY total_amount DESC) AS rn\n  FROM orders\n)\nSELECT id, status, total_amount FROM ranked WHERE rn = 1;",
    briefTrap: 'Ловушка: фильтровать по результату оконной функции (WHERE rn = 1) нельзя напрямую в том же SELECT — нужно обернуть запрос в CTE.',
    tasks: [
      {
        id: 'w5_t7',
        title: 'Самый свежий заказ каждого клиента',
        desc: "С помощью CTE и ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) выведите id заказа, user_id, total_amount и created_at только для самого последнего заказа каждого покупателя.",
        hint: "Пронумеруйте заказы внутри каждого user_id в CTE и в основном запросе оставьте WHERE rn = 1.",
        solution: "WITH ranked AS (SELECT id, user_id, total_amount, created_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) AS rn FROM orders) SELECT id, user_id, total_amount, created_at FROM ranked WHERE rn = 1;"
      },
      {
        id: 'w5_t8',
        title: 'Самый дорогой заказ в каждом статусе',
        desc: "Используя CTE и ROW_NUMBER() OVER (PARTITION BY status ORDER BY total_amount DESC), выведите status, id заказа и total_amount для самого крупного заказа внутри каждого статуса (отсортируйте по status ASC).",
        hint: "PARTITION BY status ORDER BY total_amount DESC, затем WHERE rn = 1 ORDER BY status ASC.",
        solution: "WITH ranked AS (SELECT status, id, total_amount, ROW_NUMBER() OVER (PARTITION BY status ORDER BY total_amount DESC) AS rn FROM orders) SELECT status, id, total_amount FROM ranked WHERE rn = 1 ORDER BY status ASC;"
      },
      {
        id: 'w5_t9',
        title: 'Хронология заказов каждого покупателя',
        desc: "Без фильтрации по rn = 1 выведите из orders столбцы user_id, id AS order_id, created_at и порядковый номер заказа для данного клиента (order_num), отсортировав по user_id ASC, order_num ASC.",
        hint: "ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at ASC) AS order_num",
        solution: "SELECT user_id, id AS order_id, created_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at ASC) AS order_num FROM orders ORDER BY user_id ASC, order_num ASC;"
      }
    ]
  }
];
