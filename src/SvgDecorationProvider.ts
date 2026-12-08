import * as vscode from 'vscode';

export class SvgDecorationProvider implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly changes = new vscode.EventEmitter<vscode.Uri | vscode.Uri[]>();
  readonly onDidChangeFileDecorations = this.changes.event;
  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith('.svg')) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if ((stat.type & vscode.FileType.Directory) !== 0 || (stat.type & vscode.FileType.File) === 0) return undefined;
      return new vscode.FileDecoration('[]', 'SVG 文件');
    } catch { return undefined; }
  }
  refresh(uri: vscode.Uri): void { this.changes.fire(uri); }
  dispose(): void { this.changes.dispose(); }
}
