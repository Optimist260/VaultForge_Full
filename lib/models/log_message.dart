import 'dart:convert';

enum LogType { system, build, error, unknown }

class LogMessage {
  final DateTime timestamp;
  final LogType type;
  final String payload;

  LogMessage({
    required this.timestamp,
    required this.type,
    required this.payload,
  });

  factory LogMessage.fromString(String data) {
    try {
      // Requirement: Use jsonDecode(data) to convert the string into a Map
      final Map<String, dynamic> json = jsonDecode(data);
      
      // Requirement: Map the JSON keys ('type', 'payload', 'timestamp') to class properties
      return LogMessage(
        timestamp: json['timestamp'] != null 
            ? DateTime.parse(json['timestamp']) 
            : DateTime.now(),
        type: _parseTypeString(json['type']),
        payload: json['payload'] ?? '',
      );
    } catch (e) {
      // Requirement: If decode fails, assign raw string to payload so app doesn't crash
      return LogMessage(
        timestamp: DateTime.now(),
        type: LogType.unknown,
        payload: data,
      );
    }
  }

  static LogType _parseTypeString(String? type) {
    switch (type?.toLowerCase()) {
      case 'system':
        return LogType.system;
      case 'build':
        return LogType.build;
      case 'error':
        return LogType.error;
      default:
        return LogType.unknown;
    }
  }

  @override
  String toString() => '${timestamp.toIso8601String()} [${type.name.toUpperCase()}] $payload';
}
