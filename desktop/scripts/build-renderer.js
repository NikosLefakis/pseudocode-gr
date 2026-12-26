// Χτίζει το frontend για την εφαρμογή. Δουλεύει σε αντίγραφο, γιατί το frontend/node_modules είναι μέσα στο git.
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const project  = path.join(__dirname, '..')
const source   = path.join(project, '..', 'frontend')
const copy     = path.join(project, 'build', 'frontend')
const renderer = path.join(project, 'renderer')
const KEPT_OUT = new Set(['node_modules', 'dist'])
const npm = (...args) => execFileSync('npm', args, { cwd: copy, stdio: 'inherit', shell: process.platform === 'win32' })

fs.mkdirSync(copy, { recursive: true })
for (const name of fs.readdirSync(copy)) if (name !== 'node_modules') fs.rmSync(path.join(copy, name), { recursive: true })
for (const name of fs.readdirSync(source)) if (!KEPT_OUT.has(name)) fs.cpSync(path.join(source, name), path.join(copy, name), { recursive: true })

npm('install', '--no-audit', '--no-fund')
npm('run', 'build', '--', '--mode', 'desktop', '--outDir', renderer, '--emptyOutDir')
fs.cpSync(path.join(copy, 'node_modules', 'monaco-editor', 'min', 'vs'), path.join(renderer, 'vs'), { recursive: true })
