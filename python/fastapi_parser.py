"""
FastAPI Parser - Extract API endpoints from FastAPI projects

Uses Python's AST module to parse .py files and extract route definitions,
including path parameters, query parameters, and request body types from
Pydantic models.

Usage: python fastapi_parser.py <project_path>
"""

import ast
import json
import sys
import os
from pathlib import Path
from typing import List, Dict, Any, Optional


class FastAPIVisitor(ast.NodeVisitor):
    """AST visitor to extract FastAPI route definitions"""

    def __init__(self, filepath: str):
        self.filepath = filepath
        self.endpoints = []
        self.pydantic_models = {}  # Store Pydantic model definitions

    def visit_ClassDef(self, node: ast.ClassDef):
        """Visit class definitions to capture Pydantic models"""
        # Check if class inherits from BaseModel
        for base in node.bases:
            base_name = self._get_name(base)
            if base_name in ('BaseModel', 'pydantic.BaseModel'):
                self._parse_pydantic_model(node)
                break
        self.generic_visit(node)

    def _parse_pydantic_model(self, node: ast.ClassDef):
        """Parse Pydantic model fields"""
        fields = {}
        for item in node.body:
            if isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
                field_name = item.target.id
                field_type = self._get_type_annotation(item.annotation)
                fields[field_name] = field_type
        self.pydantic_models[node.name] = fields

    def visit_FunctionDef(self, node: ast.FunctionDef):
        """Visit function definitions to find route decorators"""
        for decorator in node.decorator_list:
            endpoint = self._parse_decorator(decorator, node)
            if endpoint:
                self.endpoints.append(endpoint)
        self.generic_visit(node)

    def _parse_decorator(self, decorator: ast.expr, func_node: ast.FunctionDef) -> Optional[Dict[str, Any]]:
        """Parse route decorator (@app.get, @router.post, etc.)"""
        if not isinstance(decorator, ast.Call):
            return None

        # Get decorator name (e.g., app.get, router.post)
        decorator_name = self._get_name(decorator.func)
        if not decorator_name:
            return None

        # Check if it's a route decorator
        method = None
        for http_method in ['get', 'post', 'put', 'delete', 'patch', 'options', 'head']:
            if decorator_name.endswith(f'.{http_method}'):
                method = http_method.upper()
                break

        if not method:
            return None

        # Extract route path from first argument
        if not decorator.args:
            return None

        path_arg = decorator.args[0]
        if not isinstance(path_arg, ast.Constant):
            return None

        route_path = path_arg.value

        # Extract parameters from function signature
        path_params = self._extract_path_params(route_path)
        query_params = self._extract_query_params(func_node)
        request_body = self._extract_request_body(func_node)

        return {
            'method': method,
            'path': route_path,
            'pathParams': path_params,
            'queryParams': query_params,
            'requestBody': request_body,
            'source': {
                'file': os.path.basename(self.filepath),
                'line': decorator.lineno,
            },
        }

    def _extract_path_params(self, path: str) -> List[Dict[str, Any]]:
        """Extract path parameters from route string (e.g., /users/{id})"""
        params = []
        import re
        # Match {param} or {param:type} patterns
        pattern = r'\{(\w+)(?::(\w+))?\}'
        for match in re.finditer(pattern, path):
            param_name = match.group(1)
            param_type = match.group(2) or 'string'
            params.append({
                'name': param_name,
                'type': self._normalize_type(param_type),
                'required': True,
            })
        return params

    def _extract_query_params(self, func_node: ast.FunctionDef) -> List[Dict[str, Any]]:
        """Extract query parameters from function arguments"""
        params = []
        for arg in func_node.args.args:
            # Skip 'self' and common FastAPI dependencies
            if arg.arg in ('self', 'request', 'response', 'db', 'current_user'):
                continue

            # Check if parameter has a default value (optional)
            has_default = False
            if func_node.args.defaults:
                # Calculate if this arg has a default
                num_args = len(func_node.args.args)
                num_defaults = len(func_node.args.defaults)
                arg_index = func_node.args.args.index(arg)
                if arg_index >= (num_args - num_defaults):
                    has_default = True

            # Get type annotation
            param_type = 'string'
            if arg.annotation:
                param_type = self._get_type_annotation(arg.annotation)

            # Check if it's a Path parameter (skip if so)
            if 'Path' in param_type:
                continue

            # Query parameters are typically annotated with Query() or have no special annotation
            params.append({
                'name': arg.arg,
                'type': self._normalize_type(param_type),
                'required': not has_default,
            })

        return params

    def _extract_request_body(self, func_node: ast.FunctionDef) -> Optional[Dict[str, Any]]:
        """Extract request body type from function arguments (Pydantic models)"""
        for arg in func_node.args.args:
            if arg.annotation:
                type_name = self._get_type_annotation(arg.annotation)
                # Check if it's a Pydantic model we've seen
                if type_name in self.pydantic_models:
                    return {
                        'type': type_name,
                        'required': True,
                    }
        return None

    def _get_name(self, node: ast.expr) -> Optional[str]:
        """Get full name from AST node (e.g., app.get -> 'app.get')"""
        if isinstance(node, ast.Name):
            return node.id
        elif isinstance(node, ast.Attribute):
            value_name = self._get_name(node.value)
            if value_name:
                return f"{value_name}.{node.attr}"
            return node.attr
        return None

    def _get_type_annotation(self, annotation: ast.expr) -> str:
        """Extract type from annotation node"""
        if isinstance(annotation, ast.Name):
            return annotation.id
        elif isinstance(annotation, ast.Constant):
            return str(annotation.value)
        elif isinstance(annotation, ast.Subscript):
            # Handle generics like Optional[str], List[int]
            value_name = self._get_name(annotation.value)
            return value_name or 'Any'
        elif isinstance(annotation, ast.Attribute):
            return self._get_name(annotation) or 'Any'
        return 'Any'

    def _normalize_type(self, type_str: str) -> str:
        """Normalize Python types to standard types"""
        type_map = {
            'str': 'string',
            'int': 'integer',
            'float': 'number',
            'bool': 'boolean',
            'list': 'array',
            'dict': 'object',
            'List': 'array',
            'Dict': 'object',
            'Optional': 'string',  # Default for Optional
        }
        return type_map.get(type_str, type_str)


def parse_file(filepath: str) -> List[Dict[str, Any]]:
    """Parse a single Python file for FastAPI routes"""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            tree = ast.parse(f.read(), filename=filepath)

        visitor = FastAPIVisitor(filepath)
        visitor.visit(tree)
        return visitor.endpoints
    except Exception as e:
        print(json.dumps({'error': f'Failed to parse {filepath}: {str(e)}'}), file=sys.stderr)
        return []


def find_python_files(project_path: str) -> List[str]:
    """Find all Python files in project, excluding common directories"""
    exclude_dirs = {'venv', 'env', '.venv', '__pycache__', 'node_modules', '.git', 'tests', 'test'}
    python_files = []

    for root, dirs, files in os.walk(project_path):
        # Remove excluded directories from search
        dirs[:] = [d for d in dirs if d not in exclude_dirs]

        for file in files:
            if file.endswith('.py'):
                python_files.append(os.path.join(root, file))

    return python_files


def main():
    """Main entry point"""
    if len(sys.argv) < 2:
        print(json.dumps({'error': 'Usage: python fastapi_parser.py <project_path>'}), file=sys.stderr)
        sys.exit(1)

    project_path = sys.argv[1]

    if not os.path.exists(project_path):
        print(json.dumps({'error': f'Project path does not exist: {project_path}'}), file=sys.stderr)
        sys.exit(1)

    # Find and parse all Python files
    all_endpoints = []
    python_files = find_python_files(project_path)

    for filepath in python_files:
        endpoints = parse_file(filepath)
        all_endpoints.extend(endpoints)

    # Output JSON to stdout
    output = {'endpoints': all_endpoints}
    print(json.dumps(output, indent=2))


if __name__ == '__main__':
    main()
