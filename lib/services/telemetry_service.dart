import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_client_sse/flutter_client_sse.dart';
import 'package:flutter_client_sse/constants/sse_request_type_enum.dart';
import '../models/log_message.dart';

final telemetryStreamProvider = StreamProvider<LogMessage>((ref) {
  final controller = StreamController<LogMessage>();

  const String url = 'http://192.168.1.28:8000/api/telemetry';

  // Use the specific enum for the request method as required
  final sseStream = SSEClient.subscribeToSSE(
    method: SSERequestType.GET, 
    url: url,
    header: {
      "Accept": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  );

  final subscription = sseStream.listen(
    (SSEModel event) {
      if (event.data != null && event.data!.isNotEmpty) {
        // Map the incoming SSEModel.data string to the LogMessage factory
        try {
          // Ensure we are passing the data string correctly from the model
          final message = LogMessage.fromString(event.data!);
          controller.add(message);
        } catch (e) {
          // Handle parsing errors
        }
      }
    },
    // State Handling: If the server returns an error
    onError: (e) {
      controller.add(LogMessage(
        timestamp: DateTime.now(),
        type: LogType.error,
        payload: 'Hub Unreachable: Check Firewall/VPN',
      ));
    },
  );

  // Auto-Cleanup: Ensure the SSE subscription is cancelled when the provider is disposed
  ref.onDispose(() {
    subscription.cancel();
    controller.close();
    SSEClient.unsubscribeFromSSE();
  });

  return controller.stream;
});
