import * as vscode from 'vscode';
import { SvgDecorationProvider } from './SvgDecorationProvider';
import { SvgSymbolProvider } from './SvgSymbolProvider';

export function activate(context: vscode.ExtensionContext): void {
  const decorations = new SvgDecorationProvider();
  const watcher = vscode.workspace.createFileSystemWatcher('**/*');
  context.subscriptions.push(decorations,
    vscode.window.registerFileDecorationProvider(decorations),
    vscode.languages.registerDocumentSymbolProvider([{ language: 'xml', pattern: '**/*.svg' }, { language: 'svg', pattern: '**/*.svg' }], new SvgSymbolProvider()),
    watcher, watcher.onDidCreate(uri => decorations.refresh(uri)), watcher.onDidDelete(uri => decorations.refresh(uri)),
    watcher.onDidChange(uri => decorations.refresh(uri)));
}
export function deactivate(): void { /* VS Code disposes subscriptions. */ }
