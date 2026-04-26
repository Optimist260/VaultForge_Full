import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:dio/dio.dart';
import 'package:go_router/go_router.dart';

class HardwareScannerScreen extends StatefulWidget {
  const HardwareScannerScreen({super.key});

  @override
  State<HardwareScannerScreen> createState() => _HardwareScannerScreenState();
}

class _HardwareScannerScreenState extends State<HardwareScannerScreen> {
  final MobileScannerController controller = MobileScannerController();
  final Dio _dio = Dio();
  bool _isProcessing = false;

  Future<void> _registerHardware(String id) async {
    try {
      final response = await _dio.post(
        'http://192.168.1.100:8000/api/hardware/register', // Replace with actual backend IP
        data: {'hardwareId': id},
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Registration Successful: ${response.data}'),
            backgroundColor: const Color(0xFF39FF14),
          ),
        );
        context.pop();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Registration Failed'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      setState(() => _isProcessing = false);
      controller.start();
    }
  }

  void _showConfirmation(String id) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        backgroundColor: Colors.black,
        shape: RoundedRectangleBorder(
          side: const BorderSide(color: Color(0xFF39FF14), width: 2),
          borderRadius: BorderRadius.circular(8),
        ),
        title: const Text(
          'HARDWARE DETECTED',
          style: TextStyle(color: Color(0xFF39FF14), fontFamily: 'Courier'),
        ),
        content: Text(
          'ID: $id\n\nRegister this device?',
          style: const TextStyle(color: Colors.white, fontFamily: 'Courier'),
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              controller.start();
              setState(() => _isProcessing = false);
            },
            child: const Text('CANCEL', style: TextStyle(color: Colors.red)),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              _registerHardware(id);
            },
            child: const Text('CONFIRM', style: TextStyle(color: Color(0xFF39FF14))),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('HARDWARE SCANNER', style: TextStyle(fontFamily: 'Courier')),
        backgroundColor: Colors.black,
        elevation: 0,
      ),
      body: Stack(
        children: [
          MobileScanner(
            controller: controller,
            onDetect: (capture) {
              if (_isProcessing) return;
              final List<Barcode> barcodes = capture.barcodes;
              if (barcodes.isNotEmpty) {
                final String? code = barcodes.first.rawValue;
                if (code != null) {
                  setState(() => _isProcessing = true);
                  controller.stop();
                  _showConfirmation(code);
                }
              }
            },
          ),
          // Crosshair Overlay
          Center(
            child: Container(
              width: 200,
              height: 200,
              decoration: BoxDecoration(
                border: Border.all(color: const Color(0xFF39FF14), width: 2),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Stack(
                children: [
                  Center(
                    child: Container(
                      width: 20,
                      height: 2,
                      color: const Color(0xFF39FF14),
                    ),
                  ),
                  Center(
                    child: Container(
                      width: 2,
                      height: 20,
                      color: const Color(0xFF39FF14),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (_isProcessing)
            const Center(
              child: CircularProgressIndicator(color: Color(0xFF39FF14)),
            ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }
}
