import React, { useState } from 'react'
import { Form, Input } from 'antd'
import { useSso } from './useSso'
import { forgotPassword } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { authErrorField, authTitle, readableError } from './authErrors'
import '../../styles/shell.css'
import '../../styles/auth.css'

const USERNAME_RULES = [
  { required: true, message: 'Vui lòng nhập tên đăng nhập' },
  {
    pattern: /^[a-zA-Z0-9._-]{3,24}$/,
    message: 'Từ 3 đến 24 ký tự, chỉ gồm chữ, số và . _ -',
  },
]

const FormError = ({ children }) => (children ? <p className='mq-auth__error' role='alert'>{children}</p> : null)

/**
 * Form dùng chung cho trang /login và modal đăng nhập nhanh, gồm cả tiêu đề để ba màn
 * (đăng nhập, đăng ký, quên mật khẩu) luôn nói đúng việc đang làm.
 * mode: 'login' | 'register' — do component cha giữ để đổi qua lại.
 */
const AuthForm = ({ mode, onSwitchMode, onSuccess, reason, heading = 'h2', autoFocus = true }) => {
  const Heading = heading
  const sso = useSso()
  const [form] = Form.useForm()
  const [forgot, setForgot] = useState(false)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const { login, register } = useAuth()

  const isRegister = mode === 'register'
  const minPassword = sso.enabled ? 8 : 6

  const handleSubmit = async (values) => {
    setSubmitting(true)
    setError(null)

    const result = isRegister
      ? await register(values.username.trim(), values.password, values.displayName?.trim(), values.email?.trim())
      : await login(values.username.trim(), values.password)

    setSubmitting(false)

    if (!result.ok) {
      const field = authErrorField(result.error, mode)
      if (field && form.getFieldInstance(field)) {
        form.setFields([{ name: field, errors: [result.error] }])
        form.getFieldInstance(field).focus?.()
      } else setError(readableError(result.error))
      return
    }

    form.resetFields()
    onSuccess?.(result.user)
  }

  const requestReset = async ({ identifier }) => {
    setSubmitting(true)
    setError(null)
    try {
      await forgotPassword(identifier)
      setSent(true)
    } catch {
      setError('Chưa gửi được yêu cầu. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleForgot = (next) => {
    setForgot(next)
    setSent(false)
    setError(null)
  }

  const switchMode = () => {
    setError(null)
    form.setFields(['username', 'password'].map((name) => ({ name, errors: [] })))
    onSwitchMode?.(isRegister ? 'login' : 'register')
  }

  if (forgot) {
    return (
      <Form key='forgot' className='mq-auth' layout='vertical' requiredMark={false} onFinish={requestReset}>
        <Heading className='mq-auth__title'>Quên mật khẩu</Heading>
        <p className='mq-auth__hint'>Hướng dẫn đặt lại sẽ gửi về email của tài khoản.</p>
        <Form.Item name='identifier' label='Tên đăng nhập hoặc email' rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập hoặc email' }]}>
          <Input size='large' maxLength={254} autoComplete='username' autoFocus={autoFocus} />
        </Form.Item>
        {sent && <p className='mq-auth__note' role='status'>Nếu tài khoản có email, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.</p>}
        <FormError>{error}</FormError>
        <button type='submit' className='mq-btn mq-btn--go mq-btn--lg mq-auth__submit' disabled={submitting}>
          {submitting ? 'Đang gửi…' : 'Gửi email đặt lại mật khẩu'}
        </button>
        <p className='mq-auth__switch'>
          Nhớ ra rồi?
          <button type='button' onClick={() => toggleForgot(false)}>Đăng nhập</button>
        </p>
      </Form>
    )
  }

  return (
    <Form key='account' className='mq-auth' form={form} layout='vertical' onFinish={handleSubmit} requiredMark={false}>
      <Heading className='mq-auth__title'>{authTitle(mode, reason)}</Heading>
      {!reason && (
        <p className='mq-auth__hint'>
          {isRegister ? 'Một tài khoản, một phiếu vote.' : 'Để thêm bài, vote và trò chuyện cùng mọi người.'}
        </p>
      )}

      <Form.Item
        name='username'
        label='Tên đăng nhập'
        rules={isRegister ? USERNAME_RULES : [{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
      >
        <Input size='large' autoComplete='username' autoCapitalize='none' spellCheck={false} autoFocus={autoFocus} />
      </Form.Item>

      {isRegister && (
        <Form.Item name='displayName' label='Tên hiển thị' rules={[{ max: 40, message: 'Tối đa 40 ký tự' }]}>
          <Input size='large' placeholder='Bỏ trống thì dùng tên đăng nhập' autoComplete='nickname' />
        </Form.Item>
      )}

      {isRegister && sso.enabled && (
        <Form.Item name='email' label='Email (không bắt buộc)' rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
          <Input size='large' type='email' maxLength={254} placeholder='Để lấy lại mật khẩu khi quên' autoComplete='email' />
        </Form.Item>
      )}

      <div className='mq-auth__password'>
        <Form.Item
          name='password'
          label='Mật khẩu'
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu' },
            ...(isRegister ? [{ min: minPassword, message: `Mật khẩu phải có ít nhất ${minPassword} ký tự` }] : []),
          ]}
        >
          <Input.Password
            size='large'
            placeholder={isRegister ? `Ít nhất ${minPassword} ký tự` : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
        </Form.Item>
        {sso.enabled && !isRegister && (
          <button type='button' className='mq-auth__forgot' onClick={() => toggleForgot(true)}>Quên mật khẩu?</button>
        )}
      </div>

      <FormError>{error}</FormError>
      <button type='submit' className='mq-btn mq-btn--go mq-btn--lg mq-auth__submit' disabled={submitting}>
        {submitting ? 'Đang xử lý…' : isRegister ? 'Đăng ký' : 'Đăng nhập'}
      </button>

      {sso.enabled && !isRegister && (
        <p className='mq-auth__note'>Sau cập nhật, bạn cần đăng nhập lại một lần bằng tên đăng nhập và mật khẩu cũ.</p>
      )}

      <p className='mq-auth__switch'>
        {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}
        <button type='button' onClick={switchMode}>{isRegister ? 'Đăng nhập' : 'Đăng ký ngay'}</button>
      </p>
    </Form>
  )
}

export default AuthForm
