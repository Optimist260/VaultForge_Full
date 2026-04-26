import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_riverpod/flutter_riverpod.dart';

final commandServiceProvider = Provider((ref) => CommandService());

class CommandService {
  // TODO: Replace with your actual Desktop IPv4 Address!
  final String hubIpAddress = "192.168.1.28"; 
  final String hubApiPort = "8000";

  /// Sends a command to the Python FastAPI backend
  Future<void> dispatchAgentCommand(String instruction) async {
    try {
      final url = Uri.parse('http://$hubIpAddress:$hubApiPort/api/agent/execute');
      
      print("[CommandService] Dispatching to Hub: $instruction");

      final response = await http.post(
        url,
        headers: {"Content-Type": "application/json"},
        body: jsonEncode({
          "instruction": instruction,
          "workspace_path": "D:/PVT/VIT/APPDEV/CPMain/mad-cp/freelance-mvp-master/freelance-mvp-master", // Adjust if your desktop folder is different
          "rules": []
        }),
      ).timeout(const Duration(seconds: 5)); // 5-second timeout so the app doesn't freeze

      if (response.statusCode == 200) {
        print("[CommandService] Success: ${response.body}");
      } else {
        print("[CommandService] API Error: ${response.statusCode} - ${response.body}");
      }
    } catch (e) {
      print("[CommandService] Network Error. Is the Python backend running on $hubIpAddress? Details: $e");
    }
  }

  /// Alias for older UI buttons (like Ping Hub or Lock PC)
  Future<void> sendCommand(String instruction) async {
    return dispatchAgentCommand(instruction);
  }
}