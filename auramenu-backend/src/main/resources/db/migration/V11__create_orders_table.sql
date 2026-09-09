-- V11__create_orders_table.sql
-- MySQL-compatible version (BIGSERIAL→BIGINT AUTO_INCREMENT, JSONB→JSON, TIMESTAMP→DATETIME)

CREATE TABLE IF NOT EXISTS orders (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id BIGINT NOT NULL,
    guest_phone VARCHAR(20) NOT NULL,
    table_number VARCHAR(20) NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    placed_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    items       JSON NOT NULL,
    notes       TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_orders_phone_restaurant (guest_phone, restaurant_id),
    INDEX idx_orders_restaurant_status (restaurant_id, status),
    INDEX idx_orders_placed_at (placed_at),

    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
