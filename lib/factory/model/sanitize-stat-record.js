const defProps = [
  { name: 'id', type: 'string' },
  { name: 'count', type: 'integer' },
  { name: 'sum', type: 'float' },
  { name: 'avg', type: 'float' },
  { name: 'min', type: 'float' },
  { name: 'max', type: 'float' },
  { name: 'year', type: 'integer', format: false }
]

/**
 * Sanitize a statistical record object based on the model's properties and rules.
 * @method
 * @async
 * @memberof DoboModel
 * @param {Object} [record] - Statistical record object
 * @param {DoboModel.TOptions} [opts={}] - Options object
 * @param {Array} [opts.fields] - If not empty, only these fields will be included in the sanitized record
 * @param {Array<string>} [opts.hidden=[]] - List of fields to hide from the sanitized record
 * @param {boolean} [opts.forceNoHidden=false] - If `true`, force ALL fields to be picked, thus ignoring hidden fields. If an array, force all fields except those in the array to be picked.
 * @param {boolean} [opts.fmt=false] - If `true`, add a `_fmt` property to the sanitized record with formatted values automatically based on the model's properties and rules
 * @param {Object} [opts.req] - Request object, used for formatting values based on request context
 * @param {Object} [opts.intl] - Internationalization options, used for formatting values based on i18n context
 * @param {string} [opts.intl.lang] - Language code for formatting values
 * @param {string} [opts.intl.datetime] - Date and time style for formatting datetime values
 * @param {string} [opts.intl.date] - Date style for formatting date values
 * @param {string} [opts.intl.time] - Time style for formatting time values
 * @param {string} [opts.intl.timeZone] - Time zone for formatting date/time values
 * @returns {Object} Returns sanitized statistical record object
 */
async function sanitizeStatRecord (record = {}, filter = {}, params = {}, opts = {}, histogram = false) {
  const { hidden = [], forceNoHidden } = opts
  const { isEmpty, without, isArray, get, cloneDeep, isNumber } = this.app.lib._
  const { fillObject, isSet } = this.app.lib.aneka
  const { format } = this.app.bajo

  const props = [...defProps]
  if (histogram) {
    props.push({ name: 'date', type: 'date' })
    props.push({ name: 'month', type: 'period' })
  }
  const orig = Object.keys(record)
  for (const key of orig) {
    if (!props.find(p => p.name === key)) props.push({ name: key, type: isNumber(record[key]) ? 'float' : 'string' })
  }
  if (opts.properties) props.push(...opts.properties)

  let allHidden = without([...this.hidden, ...hidden], 'id')
  if (forceNoHidden === true) allHidden = []
  else if (isArray(forceNoHidden)) allHidden = without(allHidden, ...forceNoHidden)
  // let newFields = [...fields]
  let newFields = [] // TODO: need to find a better way to determine new fields
  if (isEmpty(newFields)) newFields = [...orig]
  if (!newFields.includes('id')) newFields.unshift('id')
  newFields = without(newFields, ...allHidden)
  const body = fillObject(record, newFields, null)
  for (const idx in props) {
    const prop = this.properties.find(p => p.name === props[idx].name)
    if (prop) props[idx] = prop
  }
  const newRecord = await this.sanitizeBody({ body, partial: true, noDefault: true, allProps: props })
  if (opts.fmt) {
    newRecord._fmt = cloneDeep(newRecord)
    const options = {
      lang: get(opts, 'req.lang', get(opts, 'intl.lang', get(this, 'app.bajo.config.intl.lang'))),
      timeZone: get(opts, 'req.site.setting.bajo.intl.timeZone', get(opts, 'intl.timeZone', get(this, 'app.bajo.config.intl.timeZone'))),
      emptyValue: get(opts, 'req.site.setting.bajo.intl.emptyValue', get(opts, 'intl.emptyValue', get(this, 'app.bajo.config.intl.emptyValue'))),
      unitSys: get(opts, 'req.site.setting.bajo.intl.unitSys', get(opts, 'intl.unitSys', get(this, 'app.bajo.config.intl.unitSys'))),
      formatter: get(opts, 'req.site.setting.bajo.intl.formatter', get(opts, 'intl.formatter', get(this, 'app.bajo.config.intl.formatter'))),
      req: get(opts, 'req')
    }
    for (const key in newRecord) {
      const prop = props.find(p => p.name === key)
      if (!prop) continue
      const value = newRecord[key]
      const _options = {
        ...options,
        field: key,
        latitude: ['lat', 'latitude'].includes(key),
        longitude: ['lon', 'lng', 'longitude'].includes(key)
      }
      if (['sum', 'avg', 'min', 'max'].includes(key)) _options.sourceField = params.field
      if (prop.format === false) newRecord._fmt[key] = isSet(value) ? (value + '') : options.emptyValue
      else newRecord._fmt[key] = format(value, prop.type, _options)
    }
  }
  return newRecord
}

export default sanitizeStatRecord
