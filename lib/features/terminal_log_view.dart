import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/telemetry_service.dart';
import '../models/log_message.dart';

class TerminalLogView extends ConsumerStatefulWidget {
  const TerminalLogView({super.key});

  @override
  ConsumerState<TerminalLogView> createState() => _TerminalLogViewState();
}

class _TerminalLogViewState extends ConsumerState<TerminalLogView> {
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
    // Listen to the telemetry stream and update the local log list
    ref.listen<AsyncValue<LogMessage>>(telemetryStreamProvider, (previous, next) {
      next.whenData((log) {
        setState(() {
          _logs.add(log);
        });
        // Auto-scroll to bottom on new log arrival
        WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());
      });
    });

    return Container(
      color: Colors.black,
      child: ListView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.all(8.0),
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
    );
  }

  String _getPrefix(LogType type) {
    switch (type) {
      case LogType.system:
        return '[SYS]';
      case LogType.build:
        return '[BLD]';
      case LogType.error:
        return '[ERR]';
      default:
        return '[???]';
    }
  }

  Color _getLogColor(LogType type) {
    switch (type) {
      case LogType.system:
        return Colors.blueAccent;
      case LogType.build:
        return Colors.greenAccent;
      case LogType.error:
        return Colors.redAccent;
      default:
        return Colors.grey;
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }
}
