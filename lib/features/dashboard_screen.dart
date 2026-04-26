import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/telemetry_service.dart';
import '../services/command_service.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  final TextEditingController _commandController = TextEditingController();

  @override
  void dispose() {
    _commandController.dispose();
    super.dispose();
  }

  void _dispatchCommand() {
    final text = _commandController.text.trim();
    if (text.isNotEmpty) {
      CommandService().dispatchAgentCommand(text);
      _commandController.clear();
      
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            '[SYS] Command Dispatched to Hub',
            style: TextStyle(fontFamily: 'monospace', color: Colors.black),
          ),
          backgroundColor: Colors.greenAccent,
          duration: Duration(seconds: 2),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final telemetryState = ref.watch(telemetryStreamProvider);

    return Scaffold(
      backgroundColor: Colors.black,
      resizeToAvoidBottomInset: true,
      appBar: AppBar(
        title: const Text('VaultForge Node Active', style: TextStyle(color: Colors.greenAccent, fontFamily: 'monospace')),
        backgroundColor: Colors.grey[900],
      ),
      body: Column(
        children: [
          // --- TOP: THE LIVE TERMINAL LOGS ---
          Expanded(
            child: telemetryState.when(
              data: (logMessage) => Container(
                padding: const EdgeInsets.all(16.0),
                alignment: Alignment.topLeft,
                child: Text(
                  '> ${logMessage.payload}',
                  style: const TextStyle(color: Colors.greenAccent, fontSize: 16, fontFamily: 'monospace'),
                ),
              ),
              loading: () => const Center(child: CircularProgressIndicator(color: Colors.greenAccent)),
              error: (err, stack) => Center(child: Text('[ERR] $err', style: const TextStyle(color: Colors.redAccent))),
            ),
          ),

          // --- AGENT DISPATCH CLI ---
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
            color: Colors.black,
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _commandController,
                    style: const TextStyle(color: Colors.greenAccent, fontFamily: 'monospace'),
                    cursorColor: Colors.greenAccent,
                    decoration: InputDecoration(
                      prefixText: '> ',
                      prefixStyle: const TextStyle(color: Colors.greenAccent, fontFamily: 'monospace'),
                      filled: true,
                      fillColor: Colors.grey[900],
                      border: const OutlineInputBorder(
                        borderSide: BorderSide.none,
                      ),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                    onSubmitted: (_) => _dispatchCommand(),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  icon: const Icon(Icons.send, color: Colors.greenAccent),
                  onPressed: _dispatchCommand,
                ),
              ],
            ),
          ),

          // --- BOTTOM: THE CONTROL DECK ---
          Container(
            padding: const EdgeInsets.all(16.0),
            color: Colors.grey[900],
            child: SafeArea(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.black,
                      foregroundColor: Colors.greenAccent,
                      side: const BorderSide(color: Colors.greenAccent),
                    ),
                    icon: const Icon(Icons.cell_tower),
                    label: const Text('Ping Hub'),
                    onPressed: () {
                      // Note: Ensure your commandServiceProvider is correctly defined, 
                      // otherwise just use CommandService().dispatchAgentCommand('ping')
                      CommandService().dispatchAgentCommand('ping');
                    },
                  ),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.red[900],
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.lock),
                    label: const Text('LOCK PC'),
                    onPressed: () {
                      CommandService().dispatchAgentCommand('lock_screen');
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}