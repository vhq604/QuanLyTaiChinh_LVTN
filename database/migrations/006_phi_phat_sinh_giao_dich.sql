-- Thêm trường phí phát sinh và lý do phát sinh cho bảng giao_dich
ALTER TABLE giao_dich
  ADD COLUMN phi_phat_sinh DECIMAL(15,2) NOT NULL DEFAULT 0.00 AFTER so_tien,
  ADD COLUMN ly_do_phat_sinh VARCHAR(255) DEFAULT NULL AFTER phi_phat_sinh;
