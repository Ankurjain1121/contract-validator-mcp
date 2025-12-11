"""
Django REST Framework Parser - Extract API endpoints from Django projects

Parses Django REST Framework ViewSets, APIViews, and serializers to extract
route definitions including URL patterns, HTTP methods, and request/response bodies.

Usage: python django_parser.py <project_path>
"""

import ast
import json
import sys
import os
import re
from typing import List, Dict, Any, Optional


class DjangoVisitor(ast.NodeVisitor):
    """AST visitor to extract Django REST Framework endpoints"""

    def __init__(self, filepath: str):
        self.filepath = filepath
        self.endpoints = []
        self.serializers = {}  # Store serializer definitions
        self.viewsets = {}  # Store ViewSet information
        self.current_class = None

    def visit_ClassDef(self, node: ast.ClassDef):
        """Visit class definitions to find ViewSets, APIViews, and Serializers"""
        self.current_class = node.name

        # Check base classes
        for base in node.bases:
            base_name = self._get_name(base)

            # Serializer classes
            if 'Serializer' in base_name:
                self._parse_serializer(node)

            # ViewSet classes
            elif 'ViewSet' in base_name or 'APIView' in base_name:
                self._parse_viewset(node)

        self.current_class = None
        self.generic_visit(node)

    def _parse_serializer(self, node: ast.ClassDef):
        """Parse Django REST Framework serializer"""
        fields = {}
        for item in node.body:
            if isinstance(item, ast.Assign):
                for target in item.targets:
                    if isinstance(target, ast.Name):
                        field_name = target.id
                        # Try to infer type from serializer field
                        field_type = self._infer_serializer_field_type(item.value)
                        fields[field_name] = field_type
        self.serializers[node.name] = fields

    def _infer_serializer_field_type(self, value_node: ast.expr) -> str:
        """Infer type from serializer field definition"""
        if isinstance(value_node, ast.Call):
            func_name = self._get_name(value_node.func)
            if func_name:
                type_map = {
                    'CharField': 'string',
                    'IntegerField': 'integer',
                    'FloatField': 'number',
                    'BooleanField': 'boolean',
                    'DateField': 'string',
                    'DateTimeField': 'string',
                    'EmailField': 'string',
                    'URLField': 'string',
                    'ListField': 'array',
                    'DictField': 'object',
                    'JSONField': 'object',
                }
                for field_type, normalized in type_map.items():
                    if field_type in func_name:
                        return normalized
        return 'string'

    def _parse_viewset(self, node: ast.ClassDef):
        """Parse ViewSet or APIView class"""
        # Store ViewSet info
        viewset_info = {
            'name': node.name,
            'serializer': None,
            'custom_actions': [],
        }

        # Look for serializer_class attribute
        for item in node.body:
            if isinstance(item, ast.Assign):
                for target in item.targets:
                    if isinstance(target, ast.Name) and target.id == 'serializer_class':
                        if isinstance(item.value, ast.Name):
                            viewset_info['serializer'] = item.value.id

            # Look for custom @action decorators
            elif isinstance(item, ast.FunctionDef):
                action_info = self._parse_action_decorator(item)
                if action_info:
                    viewset_info['custom_actions'].append(action_info)

        self.viewsets[node.name] = viewset_info

    def _parse_action_decorator(self, func_node: ast.FunctionDef) -> Optional[Dict[str, Any]]:
        """Parse @action decorator on ViewSet methods"""
        for decorator in func_node.decorator_list:
            if isinstance(decorator, ast.Call):
                decorator_name = self._get_name(decorator.func)
                if decorator_name == 'action':
                    # Extract methods and detail from decorator kwargs
                    methods = ['get']  # Default
                    detail = False

                    for keyword in decorator.keywords:
                        if keyword.arg == 'methods':
                            if isinstance(keyword.value, ast.List):
                                methods = [
                                    elt.value for elt in keyword.value.elts
                                    if isinstance(elt, ast.Constant)
                                ]
                        elif keyword.arg == 'detail':
                            if isinstance(keyword.value, ast.Constant):
                                detail = keyword.value.value

                    return {
                        'name': func_node.name,
                        'methods': [m.upper() for m in methods],
                        'detail': detail,
                        'line': func_node.lineno,
                    }
        return None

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


class URLPatternParser:
    """Parser for Django URL patterns"""

    def __init__(self, project_path: str):
        self.project_path = project_path
        self.patterns = []

    def parse_urls_file(self, filepath: str) -> List[Dict[str, Any]]:
        """Parse urls.py file to extract URL patterns"""
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()

            # Simple regex-based parsing for URL patterns
            # Matches: path('api/users/', UserViewSet.as_view())
            pattern = r"path\(['\"]([^'\"]+)['\"],\s*(\w+)"
            matches = re.finditer(pattern, content)

            for match in matches:
                url_path = match.group(1)
                viewset_name = match.group(2)
                self.patterns.append({
                    'path': url_path,
                    'viewset': viewset_name,
                })

            return self.patterns
        except Exception as e:
            print(json.dumps({'error': f'Failed to parse {filepath}: {str(e)}'}), file=sys.stderr)
            return []


def generate_endpoints_from_viewsets(
    viewsets: Dict[str, Any],
    url_patterns: List[Dict[str, Any]],
    serializers: Dict[str, Any],
    filepath: str
) -> List[Dict[str, Any]]:
    """Generate endpoint definitions from ViewSet and URL information"""
    endpoints = []

    for url_pattern in url_patterns:
        viewset_name = url_pattern['viewset']
        base_path = url_pattern['path'].rstrip('/')

        if viewset_name not in viewsets:
            continue

        viewset = viewsets[viewset_name]

        # Standard ViewSet actions
        standard_actions = [
            {'method': 'GET', 'path': f'/{base_path}/', 'action': 'list'},
            {'method': 'POST', 'path': f'/{base_path}/', 'action': 'create'},
            {'method': 'GET', 'path': f'/{base_path}/{{id}}/', 'action': 'retrieve'},
            {'method': 'PUT', 'path': f'/{base_path}/{{id}}/', 'action': 'update'},
            {'method': 'PATCH', 'path': f'/{base_path}/{{id}}/', 'action': 'partial_update'},
            {'method': 'DELETE', 'path': f'/{base_path}/{{id}}/', 'action': 'destroy'},
        ]

        for action in standard_actions:
            endpoint = {
                'method': action['method'],
                'path': action['path'],
                'pathParams': [],
                'queryParams': [],
                'requestBody': None,
                'source': {
                    'file': os.path.basename(filepath),
                    'line': 1,  # Line number not available for URL patterns
                },
            }

            # Add path parameters
            if '{id}' in action['path']:
                endpoint['pathParams'].append({
                    'name': 'id',
                    'type': 'integer',
                    'required': True,
                })

            # Add request body for create/update actions
            if action['method'] in ('POST', 'PUT', 'PATCH') and viewset['serializer']:
                endpoint['requestBody'] = {
                    'type': viewset['serializer'],
                    'required': True,
                }

            endpoints.append(endpoint)

        # Custom actions
        for custom_action in viewset['custom_actions']:
            for method in custom_action['methods']:
                path_suffix = f"{{id}}/{custom_action['name']}/" if custom_action['detail'] else f"{custom_action['name']}/"
                endpoint_path = f"/{base_path}/{path_suffix}"

                endpoint = {
                    'method': method,
                    'path': endpoint_path,
                    'pathParams': [],
                    'queryParams': [],
                    'requestBody': None,
                    'source': {
                        'file': os.path.basename(filepath),
                        'line': custom_action['line'],
                    },
                }

                if custom_action['detail']:
                    endpoint['pathParams'].append({
                        'name': 'id',
                        'type': 'integer',
                        'required': True,
                    })

                endpoints.append(endpoint)

    return endpoints


def find_python_files(project_path: str, filename_filter: Optional[str] = None) -> List[str]:
    """Find Python files in project"""
    exclude_dirs = {'venv', 'env', '.venv', '__pycache__', 'node_modules', '.git', 'migrations'}
    python_files = []

    for root, dirs, files in os.walk(project_path):
        dirs[:] = [d for d in dirs if d not in exclude_dirs]

        for file in files:
            if file.endswith('.py'):
                if filename_filter is None or filename_filter in file:
                    python_files.append(os.path.join(root, file))

    return python_files


def main():
    """Main entry point"""
    if len(sys.argv) < 2:
        print(json.dumps({'error': 'Usage: python django_parser.py <project_path>'}), file=sys.stderr)
        sys.exit(1)

    project_path = sys.argv[1]

    if not os.path.exists(project_path):
        print(json.dumps({'error': f'Project path does not exist: {project_path}'}), file=sys.stderr)
        sys.exit(1)

    # Parse views files
    all_viewsets = {}
    all_serializers = {}
    view_files = find_python_files(project_path, 'views')

    for filepath in view_files:
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                tree = ast.parse(f.read(), filename=filepath)

            visitor = DjangoVisitor(filepath)
            visitor.visit(tree)

            all_viewsets.update(visitor.viewsets)
            all_serializers.update(visitor.serializers)
        except Exception as e:
            print(json.dumps({'error': f'Failed to parse {filepath}: {str(e)}'}), file=sys.stderr)

    # Parse URL patterns
    url_parser = URLPatternParser(project_path)
    url_files = find_python_files(project_path, 'urls')

    all_url_patterns = []
    for url_file in url_files:
        patterns = url_parser.parse_urls_file(url_file)
        all_url_patterns.extend(patterns)

    # Generate endpoints
    all_endpoints = []
    for url_file in url_files:
        endpoints = generate_endpoints_from_viewsets(
            all_viewsets,
            all_url_patterns,
            all_serializers,
            url_file
        )
        all_endpoints.extend(endpoints)

    # Output JSON to stdout
    output = {'endpoints': all_endpoints}
    print(json.dumps(output, indent=2))


if __name__ == '__main__':
    main()
