import { execFile } from 'node:child_process'
import type { GitStatus } from '../shared/types'

function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, timeout: 60_000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).trim()))
      else resolve(stdout)
    })
  })
}

export async function gitStatus(cwd: string): Promise<GitStatus> {
  try {
    await git(cwd, ['rev-parse', '--is-inside-work-tree'])
  } catch {
    return { isRepo: false, changes: [] }
  }
  try {
    const out = await git(cwd, ['status', '--porcelain'])
    const branch = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => '')).trim()
    return { isRepo: true, changes: out.split('\n').filter(Boolean), branch }
  } catch (e) {
    return { isRepo: true, changes: [], error: (e as Error).message }
  }
}

export const gitInit = (cwd: string): Promise<string> => git(cwd, ['init'])

export async function gitCommit(cwd: string, message: string): Promise<string> {
  await git(cwd, ['add', '-A'])
  return git(cwd, ['commit', '-m', message])
}

export const gitPush = (cwd: string): Promise<string> => git(cwd, ['push'])
