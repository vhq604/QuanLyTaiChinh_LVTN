import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['backend/**/*.test.js', 'frontend/**/*.test.js'],
    // Không dùng secret thật và không chạy ở chế độ production khi test.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'khoa-test-chi-dung-trong-bo-kiem-thu',
    },
  },
});
