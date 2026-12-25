import { describe, expect, it } from 'vitest'
import { authErrorField, authTitle, readableError } from './authErrors'

describe('authTitle', () => {
  it('đưa lý do lên tiêu đề và đổi vế đầu khi sang đăng ký', () => {
    expect(authTitle('login', 'Đăng nhập để vote cho bài hát.')).toBe('Đăng nhập để vote cho bài hát')
    expect(authTitle('register', 'Đăng nhập để vote cho bài hát.')).toBe('Tạo tài khoản để vote cho bài hát')
  })
  it('nhận cả lý do chỉ ghi việc cần làm', () => {
    expect(authTitle('login', 'đặt cược bi-a')).toBe('Đăng nhập để đặt cược bi-a')
  })
  it('câu khác mẫu giữ nguyên, không có lý do thì tiêu đề gọn', () => {
    expect(authTitle('login', 'Đăng nhập admin để thêm bot thử.')).toBe('Đăng nhập admin để thêm bot thử')
    expect(authTitle('login', null)).toBe('Đăng nhập')
    expect(authTitle('register')).toBe('Tạo tài khoản')
  })
})

it('báo lỗi server ngay dưới ô liên quan', () => {
  expect(authErrorField('Tên đăng nhập hoặc mật khẩu không đúng', 'login')).toBe('password')
  expect(authErrorField('Tên đăng nhập đã tồn tại', 'register')).toBe('username')
  expect(authErrorField('Email đã tồn tại', 'register')).toBe('email')
  expect(authErrorField('Mật khẩu hiện tại không đúng')).toBe('currentPassword')
  expect(authErrorField('Thông tin không hợp lệ hoặc mật khẩu không đạt chính sách.', 'register')).toBeNull()
  expect(authErrorField('Lỗi server', 'login')).toBeNull()
})

it('lỗi mạng tiếng Anh của axios được đổi sang câu dễ hiểu', () => {
  expect(readableError('Network Error')).toBe('Không kết nối được máy chủ. Thử lại sau ít phút.')
  expect(readableError('Lỗi server')).toBe('Lỗi server')
})
