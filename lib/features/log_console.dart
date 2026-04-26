import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/telemetry_service.dart';
import '../models/log_message.dart';

class LogConsole extends ConsumerStatefulWidget {
  const LogConsole({super.key});

  @override
  ConsumerState<LogConsole> createState() => _LogConsoleState();
}

class _LogConsoleState extends ConsumerState<LogConsole> {
  final List<LogMessage> _logs = [];
  final ScrollController _scrollController = ScrollController();

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    // We use ref.listen to maintain a local list of logs for the terminal view
    ref.listen<AsyncValue<LogMessage>>(telemetryStreamProvider, (previous, next) {
      next.whenData((log) {
        setState(() {
          _logs.add(log);
        });
        WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());
      });
    });

    final telemetryAsync = ref.watch(telemetryStreamProvider);

    return Container(
      color: Colors.black,
      width: double.infinity,
      padding: const EdgeInsets.all(8.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              itemCount: _logs.length,
              itemBuilder: (context, index) {
                final log = _logs[index];
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2.0),
                  child: RichText(
                    text: TextSpan(
                      style: const TextStyle(
                        fontFamily: 'Courier',
                        fontSize: 13,
                      ),
                      children: [
                        TextSpan(
                          text: _getPrefix(log.type),
                          style: TextStyle(
                            color: _getLogColor(log.type),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const TextSpan(text: ' '),
                        TextSpan(
                          text: log.payload,
                          style: const TextStyle(color: Colors.white70),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          // Handle initial states
          telemetryAsync.when(
            data: (_) => const SizedBox.shrink(),
            loading: () => const Padding(
              padding: EdgeInsets.all(8.0),
              child: Text(
                '> INITIALIZING SECURE LINK...',
                style: TextStyle(color: Colors.blueAccent, fontFamily: 'Courier'),
              ),
            ),
            error: (err, stack) => Padding(
              padding: const EdgeInsets.all(8.0),
              child: Text(
                '> CONNECTION ERROR: $err',
                style: TextStyle(color: Colors.redAccent, fontFamily: 'Courier'),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _getPrefix(LogType type) {
    switch (type) {
      case LogType.system: return '[SYS]';
      case LogType.build: return '[BLD]';
      case LogType.error: return '[ERR]';
      default: return '[???]';
    }
  }

  Color _getLogColor(LogType type) {
    switch (type) {
      case LogType.system: return Colors.lightBlueAccent;
      case LogType.build: return const Color(0xFF39FF14); // Neon Green
      case LogType.error: return Colors.redAccent;
      default: return Colors.grey;
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }
}
