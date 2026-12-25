import React from 'react'
import { Tooltip } from 'antd'
import Glyph from '../Brand/Glyph'
import HallPromo from '../Home/HallPromo'
import '../../styles/play.css'

const NES_GAMES = [
  { file: '/nes/contra.nes', name: 'Contra', glyph: 'gamepad' },
  { file: '/nes/super_mario.nes', name: 'Super Mario', glyph: 'mushroom' },
]

/** Giải lao ở sidebar: game NES, công tắc tuyết (mùa Tết là hoa rơi) và lối vào Sảnh thiền. */
const BreakCorner = ({ onPlayNes, snowOn = false, onToggleSnow, petals = false }) => (
  <section className='mq-card side-block' aria-labelledby='break-corner-title'>
    <header className='side-block__head'>
      <h2 className='side-block__title' id='break-corner-title'>Giải lao</h2>
      <div className='break-toys'>
        {NES_GAMES.map(({ file, name, glyph }) => (
          <Tooltip key={file} title={name}>
            <button type='button' className='mq-iconbtn break-toy' aria-label={`Chơi ${name}`} onClick={() => onPlayNes?.(file, name)}>
              <Glyph name={glyph} size={18} weight={10} />
            </button>
          </Tooltip>
        ))}
        <Tooltip title={`${snowOn ? 'Tắt' : 'Bật'} ${petals ? 'hoa rơi' : 'tuyết'}`}>
          <button type='button' className={`mq-iconbtn break-toy${snowOn ? ' is-on' : ''}`} aria-label={`Bật/tắt hiệu ứng ${petals ? 'hoa rơi' : 'tuyết'}`} aria-pressed={snowOn} onClick={() => onToggleSnow?.()}>
            <Glyph name={petals ? 'blossom' : 'snow'} size={18} weight={10} />
          </button>
        </Tooltip>
      </div>
    </header>
    <HallPromo />
  </section>
)

export default BreakCorner
