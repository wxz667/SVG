import * as vscode from 'vscode';
import { SvgOutlineParser, type OutlineNode } from './SvgOutlineParser';

export class SvgSymbolProvider implements vscode.DocumentSymbolProvider {
  private readonly parser = new SvgOutlineParser();
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    if (!document.uri.path.toLowerCase().endsWith('.svg')) return [];
    const convert = (node: OutlineNode): vscode.DocumentSymbol => {
      const range = new vscode.Range(document.positionAt(node.start), document.positionAt(node.end));
      const selection = new vscode.Range(document.positionAt(node.start), document.positionAt(node.selectionEnd));
      const symbol = new vscode.DocumentSymbol(node.name, '', vscode.SymbolKind.Object, range, selection);
      symbol.children = node.children.map(convert);
      return symbol;
    };
    return this.parser.parse(document.getText()).map(convert);
  }
}
