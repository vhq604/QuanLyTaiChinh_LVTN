-- Đơn hàng mới phải mặc định là 'pending', không phải 'paid'.
-- Trước đây nếu câu INSERT quên truyền trạng thái, đơn sẽ được coi là đã thanh toán.
ALTER TABLE don_hang_goi_pro
  MODIFY COLUMN trang_thai VARCHAR(50) NOT NULL DEFAULT 'pending';
