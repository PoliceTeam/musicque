import React from 'react'
import SeasonBanner from '../Season/SeasonBanner'
import LookbackBanner from '../Lookback/LookbackBanner'
import NationalDayBanner from '../NationalDay/NationalDayBanner'
import DailyIdiom from '../DailyIdiom/DailyIdiom'
import '../../styles/social.css'

/** Dải sự kiện theo mùa dưới sân khấu. Mỗi thẻ tự trả null khi chưa tới ngày; không còn thẻ nào thì cả dải biến mất. */
const EventsRow = () => (
  <div className='events'>
    <SeasonBanner />
    <LookbackBanner />
    <NationalDayBanner />
    <DailyIdiom />
  </div>
)

export default EventsRow
