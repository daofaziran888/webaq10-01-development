import * as bulletin from './bulletin'
import * as scope from './scope'
import * as figure from './figure'
import * as formula from './formula'
import * as table_data from './table_data'
import * as ref_list from './ref_list'
import * as term_dict from './term_dict'
import * as revision from './revision'
import * as approval from './approval'
import * as publish_log from './publish_log'
import * as feedback from './feedback'
import * as errata from './errata'
import * as periodical from './periodical'
import * as template from './template'
import * as translation from './translation'
import * as diagram from './diagram'
import * as style_guide from './style_guide'
import * as shift_log from './shift_log'

const DOMAINS = {
  bulletin,
  scope,
  figure,
  formula,
  table_data,
  ref_list,
  term_dict,
  revision,
  approval,
  publish_log,
  feedback,
  errata,
  periodical,
  template,
  translation,
  diagram,
  style_guide,
  shift_log,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
