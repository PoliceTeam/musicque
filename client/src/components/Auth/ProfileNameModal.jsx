import React, { useEffect, useRef, useState } from 'react'
import { Form, Input, Modal } from 'antd'
import { useAuth } from '../../contexts/AuthContext'
import { authErrorField, readableError } from './authErrors'
import '../../styles/auth.css'

const ProfileNameModal = ({ open, onClose }) => {
  const { user, balance, updateProfile } = useAuth()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const values = Form.useWatch([], form)
  const changed = values && (
    values.username?.trim() !== user?.username
    || values.displayName?.trim() !== (user?.displayName || user?.username)
  )

  useEffect(() => {
    if (open) {
      form.setFieldsValue({ username: user?.username, displayName: user?.displayName || user?.username })
      setError('')
    }
  }, [open, user?.username, user?.displayName, form])

  const save = async () => {
    if (pending.current) return
    let profile
    try {
      profile = await form.validateFields()
    } catch {
      return
    }
    pending.current = true
    setSaving(true)
    setError('')
    try {
      const result = await updateProfile(profile)
      if (result.ok) onClose()
      else if (authErrorField(result.error) === 'username') form.setFields([{ name: 'username', errors: [result.error] }])
      else setError(readableError(result.error))
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title='Đổi tên tài khoản'
      onCancel={onClose}
      cancelButtonProps={{ disabled: saving }}
      closable={!saving}
      maskClosable={!saving}
      keyboard={!saving}
      onOk={save}
      okText='Đổi tên · 1.000 PC'
      cancelText='Hủy'
      confirmLoading={saving}
      okButtonProps={{ disabled: balance < 1000 || !changed, className: 'mq-account-modal__pay' }}
      centered
      width={440}
      className='mq-account-modal'
    >
      <p className='mq-auth__hint'>Đổi một hay cả hai tên đều mất 1.000 PC, chỉ trừ khi đổi thành công. Bạn đang có <strong>{balance.toLocaleString('vi-VN')} PC</strong>.</p>
      <Form form={form} className='mq-auth' layout='vertical' requiredMark={false} disabled={saving}>
        <Form.Item name='displayName' label='Tên hiển thị' rules={[
          { required: true, whitespace: true, message: 'Vui lòng nhập tên hiển thị' },
          { max: 40, message: 'Tên hiển thị tối đa 40 ký tự' },
        ]}>
          <Input size='large' maxLength={40} />
        </Form.Item>
        <Form.Item name='username' label='Tên đăng nhập (username)' extra={user?.role === 'admin'
          ? 'Tên đăng nhập admin được quản lý bằng cấu hình máy chủ.'
          : 'Dùng tên mới cho lần đăng nhập sau. 3–24 ký tự: chữ, số, . _ -'} rules={[
          { required: true, message: 'Vui lòng nhập tên đăng nhập' },
          { pattern: /^[a-zA-Z0-9._-]{3,24}$/, transform: (value) => value?.trim(), message: 'Tên đăng nhập không hợp lệ' },
        ]}>
          <Input size='large' maxLength={24} disabled={saving || user?.role === 'admin'} autoComplete='username' />
        </Form.Item>
      </Form>
      {balance < 1000 && <p className='mq-auth__error'>Bạn cần ít nhất 1.000 PC để đổi tên.</p>}
      {error && <p className='mq-auth__error' role='alert'>{error}</p>}
    </Modal>
  )
}

export default ProfileNameModal
