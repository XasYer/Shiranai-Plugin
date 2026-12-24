import YAML from 'yaml'
import fs from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { logger } from '#lib'
import chokidar from 'chokidar'
import Version from './Version.js'
import YamlReader from './YamlReader.js'

class Config {
  constructor () {
    this.config = {}
    /** 监听文件 */
    this.watcher = { config: {}, defSet: {} }

    this.initCfg()
  }

  /** 初始化配置 */
  initCfg () {
    const path = `${Version.pluginPath}/config/config/`
    if (!fs.existsSync(path)) fs.mkdirSync(path)
    const pathDef = `${Version.pluginPath}/config/default_config/`
    const files = fs.readdirSync(pathDef).filter(file => file.endsWith('.yaml'))
    for (const file of files) {
      if (!fs.existsSync(`${path}${file}`)) {
        fs.copyFileSync(`${pathDef}${file}`, `${path}${file}`)
      } else {
        const config = YAML.parse(fs.readFileSync(`${path}${file}`, 'utf8'))
        const defConfig = YAML.parse(fs.readFileSync(`${pathDef}${file}`, 'utf8'))
        const { differences, result } = this.mergeObjectsWithPriority(config, defConfig)
        if (differences) {
          fs.copyFileSync(`${pathDef}${file}`, `${path}${file}`)
          for (const key in result) {
            this.modify(file.replace('.yaml', ''), key, result[key])
          }
        }
      }
      this.watch(`${path}${file}`, file.replace('.yaml', ''), 'config')
    }
  }

  /** 圈小猫 */
  get catchTheCat () {
    return this.getDefOrConfig('catchTheCat')
  }

  /** 连连看相关 */
  get linkGame () {
    return this.getDefOrConfig('linkGame')
  }

  /** 人生重开模拟器相关 */
  get remake () {
    return this.getDefOrConfig('remake')
  }

  /** 今日超能力相关 */
  get todaySuperPower () {
    return this.getDefOrConfig('todaySuperPower')
  }

  /** 占卜相关 */
  get shindan () {
    return this.getDefOrConfig('shindan')
  }

  /** 淫语相关 */
  get yinlish () {
    return this.getDefOrConfig('yinlish')
  }

  /** 默认配置和用户配置 */
  getDefOrConfig (name) {
    const def = this.getdefSet(name)
    const config = this.getConfig(name)
    return { ...def, ...config }
  }

  /** 默认配置 */
  getdefSet (name) {
    return this.getYaml('default_config', name)
  }

  /** 用户配置 */
  getConfig (name) {
    return this.getYaml('config', name)
  }

  /**
   * 获取配置yaml
   * @param type 默认跑配置-defSet，用户配置-config
   * @param name 名称
   */
  getYaml (type, name) {
    const file = `${Version.pluginPath}/config/${type}/${name}.yaml`
    const key = `${type}.${name}`

    if (this.config[key]) return this.config[key]

    this.config[key] = YAML.parse(
      fs.readFileSync(file, 'utf8')
    )

    this.watch(file, name, type)

    return this.config[key]
  }

  /** 监听配置文件 */
  watch (file, name, type = 'default_config') {
    const key = `${type}.${name}`
    if (this.watcher[key]) return

    const watcher = chokidar.watch(file)
    watcher.on('change', async path => {
      delete this.config[key]
      logger.mark(`[${Version.pluginName}][修改配置文件][${type}][${name}]`)
    })

    this.watcher[key] = watcher
  }

  /**
   * 修改设置
   * @param {String} name 文件名
   * @param {String} key 修改的key值
   * @param {String|Number} value 修改的value值
   * @param {'config'|'default_config'} type 配置文件或默认
   */
  modify (name, key, value, type = 'config') {
    const path = `${Version.pluginPath}/config/${type}/${name}.yaml`
    new YamlReader(path).set(key, value)
    delete this.config[`${type}.${name}`]
  }

  mergeObjectsWithPriority (objA, objB) {
    const isPlainObject = value => {
      if (value === null || typeof value !== 'object') return false
      const prototype = Object.getPrototypeOf(value)
      return prototype === Object.prototype || prototype === null
    }

    const merge = (userConfig, defaultConfig) => {
      if (!isPlainObject(userConfig) || !isPlainObject(defaultConfig)) {
        return userConfig === undefined ? defaultConfig : userConfig
      }

      const result = { ...defaultConfig }
      for (const key of Object.keys(userConfig)) {
        const userValue = userConfig[key]
        const defaultValue = defaultConfig[key]
        result[key] = isPlainObject(userValue) && isPlainObject(defaultValue)
          ? merge(userValue, defaultValue)
          : userValue
      }
      return result
    }

    const differences = !isDeepStrictEqual(objA, objB)
    const result = merge(objA, objB)

    return {
      differences,
      result
    }
  }
}
export default new Config()
