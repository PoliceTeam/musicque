import React, { useEffect, useRef, useState } from 'react'
import { Form, Input, Modal } from 'antd'
import { useSso } from './useSso'
import { useAuth } from '../../contexts/AuthContext'
import { authErrorField, readableError } from './authErrors'
import '../../styles/auth.css'

const ChangePasswordModal = ({ open, onClose }) => {
  const { user, changePassword } = useAuth()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const sso = useSso()
  const isAdmin = user?.role === 'admin' && !sso.enabled

  useEffect(() => {
    form.resetFields()
    setError('')
  }, [open, form])

  const save = async () => {
    if (pending.current || isAdmin) return
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    pending.current = true
    setSaving(true)
    setError('')
    try {
      const result = await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      if (result.ok) {
        form.resetFields()
        onClose()
      } else if (authErrorField(result.error) === 'currentPassword') form.setFields([{ name: 'currentPassword', errors: [result.error] }])
      else setError(readableError(result.error))
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  return (
    <Modal open={open} title='Đổi mật khẩu đăng nhập' onCancel={onClose} onOk={save}
      okText='Đổi mật khẩu miễn phí' cancelText='Hủy' confirmLoading={saving}
      okButtonProps={{ disabled: isAdmin }} cancelButtonProps={{ disabled: saving }}
      closable={!saving} maskClosable={!saving} keyboard={!saving} centered width={440} className='mq-account-modal'>
      <p className='mq-auth__hint'>{isAdmin
        ? 'Mật khẩu admin được quản lý bằng cấu hình máy chủ (ADMIN_PASSWORD).'
        : 'Đổi mật khẩu không mất PC. Dùng mật khẩu mới cho lần đăng nhập sau.'}</p>
      {!isAdmin && (
        <Form form={form} className='mq-auth' layout='vertical' requiredMark={false} disabled={saving}>
          <Form.Item name='currentPassword' label='Mật khẩu hiện tại' rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}>
            <Input.Password size='large' autoComplete='current-password' />
          </Form.Item>
          <Form.Item name='newPassword' label='Mật khẩu mới' dependencies={['currentPassword']} rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu mới' },
            { min: sso.enabled ? 8 : 6, message: `Mật khẩu phải có ít nhất ${sso.enabled ? 8 : 6} ký tự` },
            { validator: (_, value) => !value || (sso.enabled ? value.length <= 200 : new TextEncoder().encode(value).length <= 72)
              ? Promise.resolve() : Promise.reject(new Error(sso.enabled ? 'Mật khẩu không được vượt quá 200 ký tự' : 'Mật khẩu không được vượt quá 72 byte')) },
            ({ getFieldValue }) => ({ validator: (_, value) => !value || value !== getFieldValue('currentPassword')
              ? Promise.resolve() : Promise.reject(new Error('Mật khẩu mới phải khác mật khẩu hiện tại')) }),
          ]}>
            <Input.Password size='large' autoComplete='new-password' />
          </Form.Item>
          <Form.Item name='confirmPassword' label='Nhập lại mật khẩu mới' dependencies={['newPassword']} rules={[
            { required: true, message: 'Vui lòng nhập lại mật khẩu mới' },
            ({ getFieldValue }) => ({ validator: (_, value) => !value || value === getFieldValue('newPassword')
              ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp')) }),
          ]}>
            <Input.Password size='large' autoComplete='new-password' />
          </Form.Item>
        </Form>
      )}
      {error && <p className='mq-auth__error' role='alert'>{error}</p>}
    </Modal>
  )
}

export default ChangePasswordModal
