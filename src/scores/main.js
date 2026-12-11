import m from 'mithril'
import '@csstools/normalize.css'
import '../styles/root/root.css'
import './scores.css'
import { Compare } from './Compare'
import { Add } from './Add'
import { Library } from './Library'

m.route.prefix = '#'
m.route(document.getElementById('scores'), '/compare', {
  '/compare': Compare,
  '/compare/:name': Compare,
  '/add': Add,
  '/imslp': Library,
})
