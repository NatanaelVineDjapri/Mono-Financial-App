// Migration 15 -> 16: the portfolio becomes a record of trades (the owner's redesign). A stock's quantity and average
// buy price are no longer stored: they come out of its trades (v_trade_walk, weighted average; a sale does not change
// the average). Buying moves money from a rupiah account into the portfolio's own hidden account as an ordinary
// transfer (so it is neither income nor expense), selling moves it back; a fee is an expense and a dividend income.
// 'open' is a holding that was already owned: no money moves.
//
//   v_position_value      each stock with its quantity and average, in rupiah: market_idr and cost_idr.
//   v_trade_realized      what each sale made over the average it was bought at.
//   v_portfolio_counted   what net worth adds: the value of the stocks by settings.portfolio_net_worth ('market'
//                         default, 'cost', 'off') minus the money standing in the hidden accounts, which is already
//                         inside the account balances.
//
// The hidden account holds buys minus sells, so it may be below zero after a profitable sale: the balance guards leave
// it alone. Records a trade made cannot be changed or deleted from the transaction list (linked_to_trade).
import type { Db } from '../types';

const VALUE_E4 = (qty: string, price: string) => `((${qty} / 10000) * ${price} + (${qty} % 10000) * ${price} / 10000)`;
const TO_IDR = (valueE4: string, currency: string) =>
  `CASE WHEN ${currency} = 'IDR' THEN (${valueE4} + 5000) / 10000
        WHEN x.rate_e4 IS NULL THEN NULL
        ELSE ((${valueE4} / 10000) * x.rate_e4 + (${valueE4} % 10000) * x.rate_e4 / 10000 + 5000) / 10000 END`;

const OFF = "NOT EXISTS (SELECT 1 FROM meta WHERE key = 'guards_off' AND value = '1')";
const BORROWED = "b.account_id IN (SELECT account_id FROM debts WHERE direction = 'borrowed')";
const INVEST_IDS = 'SELECT invest_account_id FROM portfolios WHERE invest_account_id IS NOT NULL';
const INVEST = `b.account_id IN (${INVEST_IDS})`;

const guard = (name: string, event: string, rows: string) => `
DROP TRIGGER ${name};
CREATE TRIGGER ${name} AFTER ${event} ON transactions
WHEN ${OFF}
BEGIN
  SELECT RAISE(ABORT, 'insufficient_balance')
  WHERE EXISTS (SELECT 1 FROM v_pocket_balance b WHERE b.balance < 0 AND NOT ${BORROWED} AND NOT ${INVEST} AND (${rows}));
  SELECT RAISE(ABORT, 'debt_overpaid')
  WHERE EXISTS (SELECT 1 FROM v_pocket_balance b WHERE b.balance > 0 AND ${BORROWED} AND (${rows}));
END;`;

const NEW = '(b.account_id = NEW.account_id AND b.currency = NEW.currency) OR (b.account_id = NEW.to_account_id AND b.currency = NEW.to_currency)';
const OLD = '(b.account_id = OLD.account_id AND b.currency = OLD.currency) OR (b.account_id = OLD.to_account_id AND b.currency = OLD.to_currency)';

const LINKED = 'EXISTS (SELECT 1 FROM stock_trades s WHERE s.cash_tx_id = OLD.id OR s.fee_tx_id = OLD.id)';
const OVERSOLD = (position: string) => `
  SELECT RAISE(ABORT, 'oversold')
  WHERE EXISTS (SELECT 1 FROM v_trade_walk w WHERE w.position_id = ${position} AND w.qty_after < 0);`;

// The next average after a purchase: a + (p - a) * bought / (held + bought), rounded half away from zero. Counted in
// whole shares when both are whole, so the product stays far from overflowing.
const WHOLE = '(w.qty_after % 10000 = 0 AND o.qty_e4 % 10000 = 0)';
const BOUGHT = `(CASE WHEN ${WHOLE} THEN o.qty_e4 / 10000 ELSE o.qty_e4 END)`;
const HELD_AFTER = `(CASE WHEN ${WHOLE} THEN (w.qty_after + o.qty_e4) / 10000 ELSE w.qty_after + o.qty_e4 END)`;
const NUM = `((o.price_e4 - w.avg_after) * ${BOUGHT})`;
const NEXT_AVG = `w.avg_after + (2 * ${NUM} + CASE WHEN ${NUM} >= 0 THEN ${HELD_AFTER} ELSE -${HELD_AFTER} END) / (2 * ${HELD_AFTER})`;

export async function addStockTrades(db: Db): Promise<void> {
  await db.execAsync(`
-- the columns first: changing a table re-reads every view, so they all have to be there still
ALTER TABLE portfolios ADD COLUMN invest_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE stock_quotes ADD COLUMN source TEXT NOT NULL DEFAULT 'yahoo' CHECK (source IN ('yahoo', 'manual'));

-- a person whose net worth did not count the stocks (the old default) keeps it that way
INSERT INTO settings (key, value)
SELECT 'portfolio_net_worth', 'off'
WHERE EXISTS (SELECT 1 FROM positions) AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'portfolio_net_worth');

-- positions loses its quantity and average. Built again under the same name (no rename, which would re-read views
-- that are gone for a moment); v_net_worth stays as it is, it only reads v_portfolio_counted by name.
CREATE TEMP TABLE positions_old AS SELECT * FROM positions;
DROP VIEW v_net_worth_by_month;
DROP VIEW v_portfolio_counted;
DROP VIEW v_position_value;
DROP TABLE positions;
CREATE TABLE positions (
  id           INTEGER PRIMARY KEY,
  portfolio_id INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  symbol       TEXT    NOT NULL CHECK (length(symbol) BETWEEN 1 AND 20),
  name         TEXT    NOT NULL DEFAULT '',
  exchange     TEXT    NOT NULL DEFAULT '',
  currency     TEXT    NOT NULL REFERENCES currencies(code),
  created_at   TEXT    NOT NULL,
  UNIQUE (portfolio_id, symbol)
);
INSERT INTO positions SELECT id, portfolio_id, symbol, name, exchange, currency, created_at FROM positions_old;

CREATE TABLE stock_trades (
  id          INTEGER PRIMARY KEY,
  position_id INTEGER NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL CHECK (kind IN ('open', 'buy', 'sell', 'dividend')),
  traded_on   TEXT    NOT NULL CHECK (date(traded_on) = traded_on),
  qty_e4      INTEGER NOT NULL CHECK (qty_e4 > 0),
  price_e4    INTEGER NOT NULL CHECK (price_e4 > 0),
  fee_idr     INTEGER NOT NULL DEFAULT 0 CHECK (fee_idr >= 0),
  amount_idr  INTEGER NOT NULL DEFAULT 0 CHECK (amount_idr >= 0),
  cash_tx_id  INTEGER REFERENCES transactions(id),
  fee_tx_id   INTEGER REFERENCES transactions(id),
  created_at  TEXT    NOT NULL
);
CREATE INDEX idx_stock_trades_position ON stock_trades (position_id, traded_on);

CREATE TABLE stock_prices (
  symbol   TEXT    NOT NULL,
  on_date  TEXT    NOT NULL CHECK (date(on_date) = on_date),
  price_e4 INTEGER NOT NULL CHECK (price_e4 > 0),
  source   TEXT    NOT NULL CHECK (source IN ('yahoo', 'manual')),
  PRIMARY KEY (symbol, on_date)
) WITHOUT ROWID;

INSERT INTO stock_trades (position_id, kind, traded_on, qty_e4, price_e4, created_at)
SELECT id, 'open', substr(created_at, 1, 10), qty_e4, avg_price_e4, created_at FROM positions_old;
DROP TABLE positions_old;

CREATE VIEW v_trade_walk AS
WITH RECURSIVE o AS (
  SELECT id, position_id, kind, qty_e4, price_e4,
         ROW_NUMBER() OVER (PARTITION BY position_id ORDER BY traded_on, kind = 'sell', id) AS n
  FROM stock_trades WHERE kind <> 'dividend'
),
w(position_id, n, trade_id, kind, qty_e4, price_e4, before_avg, qty_after, avg_after) AS (
  SELECT position_id, n, id, kind, qty_e4, price_e4, 0,
         CASE WHEN kind = 'sell' THEN -qty_e4 ELSE qty_e4 END,
         CASE WHEN kind = 'sell' THEN 0 ELSE price_e4 END
  FROM o WHERE n = 1
  UNION ALL
  SELECT o.position_id, o.n, o.id, o.kind, o.qty_e4, o.price_e4, w.avg_after,
         w.qty_after + CASE WHEN o.kind = 'sell' THEN -o.qty_e4 ELSE o.qty_e4 END,
         CASE WHEN o.kind = 'sell' THEN w.avg_after
              WHEN w.qty_after <= 0 THEN o.price_e4
              ELSE ${NEXT_AVG} END
  FROM w JOIN o ON o.position_id = w.position_id AND o.n = w.n + 1
)
SELECT * FROM w;

CREATE VIEW v_position_value AS
WITH state AS (SELECT position_id, qty_after, avg_after, MAX(n) AS n FROM v_trade_walk GROUP BY position_id),
held AS (
  SELECT p.*, COALESCE(s.qty_after, 0) AS qty_e4, COALESCE(s.avg_after, 0) AS avg_price_e4
  FROM positions p LEFT JOIN state s ON s.position_id = p.id
)
SELECT p.id, p.portfolio_id, p.symbol, p.name, p.exchange, p.currency, p.qty_e4, p.avg_price_e4,
       q.price_e4, q.prev_close_e4, q.as_of, q.source AS price_source,
       CASE WHEN q.price_e4 IS NULL THEN NULL ELSE ${TO_IDR(VALUE_E4('p.qty_e4', 'q.price_e4'), 'p.currency')} END AS market_idr,
       ${TO_IDR(VALUE_E4('p.qty_e4', 'p.avg_price_e4'), 'p.currency')} AS cost_idr
FROM held p
LEFT JOIN stock_quotes q ON q.symbol = p.symbol AND q.currency = p.currency
LEFT JOIN v_latest_fx x ON x.currency = p.currency;

CREATE VIEW v_trade_realized AS
SELECT w.trade_id, w.position_id, w.qty_e4,
       CASE WHEN w.price_e4 >= w.before_avg THEN 1 ELSE -1 END
         * (${TO_IDR(VALUE_E4('w.qty_e4', 'ABS(w.price_e4 - w.before_avg)'), 'p.currency')}) AS realized_idr
FROM v_trade_walk w
JOIN positions p ON p.id = w.position_id
LEFT JOIN v_latest_fx x ON x.currency = p.currency
WHERE w.kind = 'sell';

CREATE VIEW v_portfolio_counted AS
WITH mode AS (SELECT COALESCE((SELECT value FROM settings WHERE key = 'portfolio_net_worth'), 'market') AS m),
inv AS (SELECT COALESCE(SUM(balance), 0) AS invested FROM v_account_balance WHERE id IN (${INVEST_IDS}))
SELECT COALESCE((SELECT SUM(CASE mode.m WHEN 'market' THEN COALESCE(v.market_idr, v.cost_idr) WHEN 'cost' THEN v.cost_idr END)
                 FROM v_position_value v, mode), 0) - inv.invested AS value,
       (SELECT COALESCE(SUM(mode.m <> 'off' AND v.qty_e4 > 0 AND v.cost_idr IS NULL), 0) FROM v_position_value v, mode) AS missing,
       inv.invested AS invested
FROM inv;

-- past months hold the money at what was put in; not counting stocks takes that month's money out again
CREATE VIEW v_net_worth_by_month AS
SELECT m.month,
       m.net_worth_accounts + CASE
         WHEN COALESCE((SELECT value FROM settings WHERE key = 'portfolio_net_worth'), 'market') = 'off'
         THEN -COALESCE((SELECT SUM(CASE WHEN t.to_account_id IN (${INVEST_IDS}) THEN t.amount_to ELSE 0 END
                                  - CASE WHEN t.account_id IN (${INVEST_IDS}) THEN t.amount ELSE 0 END)
                         FROM transactions t WHERE substr(t.occurred_on, 1, 7) <= m.month), 0)
         ELSE (SELECT value FROM v_portfolio_counted) END AS net_worth
FROM v_net_worth_by_month_accounts m;

${guard('trg_tx_balance_ins', 'INSERT', NEW)}
${guard('trg_tx_balance_upd', 'UPDATE', `${NEW} OR ${OLD}`)}
${guard('trg_tx_balance_del', 'DELETE', OLD)}

CREATE TRIGGER trg_trade_tx_del BEFORE DELETE ON transactions
WHEN ${OFF} AND ${LINKED}
BEGIN
  SELECT RAISE(ABORT, 'linked_to_trade');
END;

CREATE TRIGGER trg_trade_tx_upd BEFORE UPDATE ON transactions
WHEN ${OFF} AND ${LINKED} AND (
  NEW.kind <> OLD.kind OR NEW.amount <> OLD.amount OR NEW.amount_to IS NOT OLD.amount_to OR NEW.occurred_on <> OLD.occurred_on
  OR (OLD.account_id IN (${INVEST_IDS}) AND NEW.account_id <> OLD.account_id)
  OR (OLD.to_account_id IN (${INVEST_IDS}) AND NEW.to_account_id IS NOT OLD.to_account_id))
BEGIN
  SELECT RAISE(ABORT, 'linked_to_trade');
END;

CREATE TRIGGER trg_trade_ins AFTER INSERT ON stock_trades
WHEN ${OFF}
BEGIN${OVERSOLD('NEW.position_id')}
END;

CREATE TRIGGER trg_trade_del AFTER DELETE ON stock_trades
WHEN ${OFF}
BEGIN${OVERSOLD('OLD.position_id')}
END;

DROP VIEW v_integrity_issues;
CREATE VIEW v_integrity_issues AS
SELECT 'negative_balance'     AS issue, b.account_id || '/' || b.currency AS ref FROM v_pocket_balance b WHERE b.balance < 0 AND NOT ${BORROWED} AND NOT ${INVEST}
UNION ALL
SELECT 'debt_overpaid',        b.account_id || '/' || b.currency FROM v_pocket_balance b WHERE b.balance > 0 AND ${BORROWED}
UNION ALL
SELECT 'oversold',             CAST(position_id AS TEXT) FROM v_trade_walk WHERE qty_after < 0
UNION ALL
SELECT 'future_date',          CAST(id AS TEXT) FROM transactions WHERE occurred_on > date('now', 'localtime')
UNION ALL
SELECT 'before_opening_date',  CAST(t.id AS TEXT) FROM transactions t
  JOIN v_pocket p ON p.account_id = t.account_id AND p.currency = t.currency WHERE t.occurred_on < p.opening_date
UNION ALL
SELECT 'category_kind_mismatch', CAST(t.id AS TEXT) FROM transactions t
  JOIN categories c ON c.id = t.category_id WHERE t.kind <> 'transfer' AND c.kind <> t.kind
UNION ALL
SELECT 'currency_not_in_account', CAST(t.id AS TEXT) FROM transactions t
  WHERE NOT EXISTS (SELECT 1 FROM v_pocket p WHERE p.account_id = t.account_id AND p.currency = t.currency)
     OR (t.to_account_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM v_pocket p WHERE p.account_id = t.to_account_id AND p.currency = t.to_currency))
UNION ALL
SELECT 'missing_fx_rate', p.currency FROM v_pocket p
  WHERE p.currency <> 'IDR' AND NOT EXISTS (SELECT 1 FROM fx_rates f WHERE f.currency = p.currency) GROUP BY p.currency
UNION ALL
SELECT 'over_monthly_limit',   b.month FROM budgets b GROUP BY b.month
  HAVING SUM(b.limit_amount) > COALESCE((SELECT amount FROM monthly_limits m WHERE m.month = b.month), 0);
`);
}
