import React, { useEffect, useRef, useState } from 'react'
import { Modal } from 'antd'
import AuthForm from './AuthForm'
import { useAuth } from '../../contexts/AuthContext'

/**
 * Modal đăng nhập/đăng ký bật lên khi guest chạm vào hành động cần tài khoản
 * (thêm bài, vote, đánh giá câu nói của ngày). Lý do trở thành tiêu đề.
 */
const AuthModal = () => {
  const { authModal, closeAuthModal } = useAuth()
  const [mode, setMode] = useState('login')
  const bodyRef = useRef(null)

  useEffect(() => {
    if (authModal?.mode) setMode(authModal.mode)
  }, [authModal])

  return (
    <Modal
      open={Boolean(authModal)}
      onCancel={closeAuthModal}
      // antd tự kéo focus về khung modal sau khi mở, nên autoFocus của ô nhập bị mất
      afterOpenChange={(open) => { if (open) bodyRef.current?.querySelector('input')?.focus() }}
      footer={null}
      centered
      destroyOnHidden
      width={400}
      className='mq-auth-modal'
    >
      <div ref={bodyRef}>
        <img className='mq-auth-modal__logo' src='/brand/favicon.svg' alt='' width='44' height='44' />
        <AuthForm mode={mode} onSwitchMode={setMode} onSuccess={closeAuthModal} reason={authModal?.reason} />
      </div>
    </Modal>
  )
}

export default AuthModal
