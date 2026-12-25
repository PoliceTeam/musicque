import React from 'react'
import ErrorBoundary from './ErrorBoundary'
import PoliteMark from './Brand/PoliteMark'

/**
 * Rào từng khu của trang: một khu lỗi thì chỉ khu đó đổi thành thẻ "thử lại", phần còn lại vẫn dùng được.
 * quiet: khu trang trí (tuyết, linh vật), lỗi thì lặng lẽ biến mất.
 */
const SectionGuard = ({ name, quiet = false, children }) => (
  <ErrorBoundary
    label={name}
    fallback={quiet ? null : ({ retry }) => (
      <section className='mq-card mq-empty' role='alert'>
        <PoliteMark size={40} />
        <strong>{name} đang trục trặc</strong>
        <span>Các phần khác vẫn dùng bình thường.</span>
        <button type='button' className='mq-btn mq-btn--sm' style={{ marginTop: 10 }} onClick={retry}>Thử lại</button>
      </section>
    )}
  >
    {children}
  </ErrorBoundary>
)

export default SectionGuard
