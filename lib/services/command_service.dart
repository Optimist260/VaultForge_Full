import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

final commandServiceProvider = Provider((ref) => CommandService());

class CommandService {
  final String _baseUrl = 'http://192.168.1.5:8000/api/command';

  Future<void> sendCommand(String commandType) async {
    try {
      final response = await http.post(
        Uri.parse(_baseUrl),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'command_type': commandType}),
      ).timeout(const Duration(seconds: 5));

      // Requirement: Print the status code
      print('Command Response Status: ${response.statusCode}');

      if (response.statusCode != 200) {
        throw Exception('Server returned status code ${response.statusCode}');
      }
    } catch (e) {
      // Requirement: Handle network timeouts and errors
      print('Command Error: $e');
      throw Exception('Failed to send command. Hub might be offline or request timed out.');
    }
  }
}
