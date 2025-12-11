"""
Flask Parser - Extract API endpoints from Flask projects

Parses Flask applications to extract route definitions from @app.route()
and @blueprint.route() decorators, including HTTP methods and path parameters.

Usage: python flask_parser.py <project_path>
"""

import ast
import json
import sys
import os
import re
from typing import List, Dict, Any, Optional


class FlaskVisitor(ast.NodeVisitor):
    """AST visitor to extract Flask route definitions"""

    def __init__(self, filepath: str):
        self.filepath = filepath
        self.endpoints = []

    def visit_FunctionDef(self, node: ast.FunctionDef):
        """Visit function definitions to find route decorators"""
        for decorator in node.decorator_list:
            endpoint = self._parse_route_decorator(decorator, node)
            if endpoint:
                self.endpoints.append(endpoint)
        self.generic_visit(node)

    def _parse_route_decorator(self, decorator: ast.expr, func_node: ast.FunctionDef) -> Optional[Dict[str, Any]]:
        """Parse Flask route decorator (@app.route, @blueprint.route)"""
        if not isinstance(decorator, ast.Call):
            return None

        # Get decorator name (e.g., app.route, blueprint.route)
        decorator_name = self._get_name(decorator.func)
        if not decorator_name or not decorator_name.endswith('.route'):
            return None

        # Extract route path from first argument
        if not decorator.args:
            return None

        path_arg = decorator.args[0]
        if not isinstance(path_arg, ast.Constant):
            return None

        route_path = path_arg.value

        # Extract HTTP methods from decorator kwargs
        methods = ['GET']  # Default method
        for keyword in decorator.keywords:
            if keyword.arg == 'methods':
                if isinstance(keyword.value, ast.List):
                    methods = [
                        elt.value for elt in keyword.value.elts
                        if isinstance(elt, ast.Constant)
                    ]

        # Extract path parameters from route string
        path_params = self._extract_path_params(route_path)

        # Create endpoint for each HTTP method
        # Return first method, will handle multiple methods in calling code
        return {
            'method': methods[0].upper() if methods else 'GET',
            'path': route_path,
            'methods': [m.upper() for m in methods],
            'pathParams': path_params,
            'queryParams': [],  # Flask doesn't declare query params in routes
            'requestBody': None,  # Flask doesn't use type hints for request bodies typically
            'source': {
                'file': os.path.basename(self.filepath),
                'line': decorator.lineno,
            },
        }

    def _extract_path_params(self, path: str) -> List[Dict[str, Any]]:
        """Extract path parameters from Flask route string (e.g., /users/<id> or /users/<int:id>)"""
        params = []
        # Match <type:name> or <name> patterns
        pattern = r'<(?:(\w+):)?(\w+)>'
        for match in re.finditer(pattern, path):
            param_type = match.group(1) or 'string'
            param_name = match.group(2)

            # Normalize Flask type converters
            normalized_type = self._normalize_type(param_type)

            params.append({
                'name': param_name,
                'type': normalized_type,
                'required': True,
            })
        return params

    def _normalize_type(self, flask_type: str) -> str:
        """Normalize Flask type converters to standard types"""
        type_map = {
            'string': 'string',
            'int': 'integer',
            'float': 'number',
            'path': 'string',  # path converter allows slashes
            'uuid': 'string',
            'any': 'string',
        }
        return type_map.get(flask_type, 'string')

    def _get_name(self, node: ast.expr) -> Optional[str]:
        """Get full name from AST node"""
        if isinstance(node, ast.Name):
            return node.id
        elif isinstance(node, ast.Attribute):
            value_name = self._get_name(node.value)
            if value_name:
                return f"{value_name}.{node.attr}"
            return node.attr
        return None


def parse_file(filepath: str) -> List[Dict[str, Any]]:
    """Parse a single Python file for Flask routes"""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            tree = ast.parse(f.read(), filename=filepath)

        visitor = FlaskVisitor(filepath)
        visitor.visit(tree)

        # Expand endpoints that have multiple methods
        expanded_endpoints = []
        for endpoint in visitor.endpoints:
            if 'methods' in endpoint and len(endpoint['methods']) > 1:
                # Create separate endpoint for each method
                for method in endpoint['methods']:
                    endpoint_copy = endpoint.copy()
                    endpoint_copy['method'] = method
                    del endpoint_copy['methods']
                    expanded_endpoints.append(endpoint_copy)
            else:
                # Single method endpoint
                if 'methods' in endpoint:
                    del endpoint['methods']
                expanded_endpoints.append(endpoint)

        return expanded_endpoints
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
        print(json.dumps({'error': 'Usage: python flask_parser.py <project_path>'}), file=sys.stderr)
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
