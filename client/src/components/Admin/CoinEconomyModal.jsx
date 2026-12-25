import React from 'react'
import { Modal } from 'antd'
import CoinEconomyPanel from './CoinEconomyPanel'

const CoinEconomyModal = ({ open, onClose }) => (
  <Modal
    open={open}
    onCancel={onClose}
    footer={null}
    width={900}
    centered
    destroyOnHidden={false}
    className='coin-economy-modal'
    title={null}
  >
    <CoinEconomyPanel active={open} />
  </Modal>
)

export default CoinEconomyModal
