import { useMutation } from '@apollo/client/react';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store'; // <--- CRITICAL IMPORT ADDED
import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SEND_MESSAGE } from '../../src/graphql/queries';

interface ChatData {
  chat: { id: string; text: string; sender: string; };
}

export default function ChatScreen() {
  const [text, setText] = useState('');
  const [messages, setMessages] = useState([{ id: '1', text: 'Hello! Upload a PDF to start.', sender: 'ai' }]);
  const [uploading, setUploading] = useState(false);
  const [currentFile, setCurrentFile] = useState('No file uploaded');

  const [sendMessageToApi] = useMutation<ChatData>(SEND_MESSAGE, {
    onCompleted: (data) => {
      setMessages((prev) => [...prev, { id: data.chat.id, text: data.chat.text, sender: 'ai' }]);
    },
    onError: (error) => {
      // If the Chat also fails with "Authentication Required", 
      // check your src/graphql/client.ts for the JWT interceptor!
      Alert.alert("Chat Error", error.message);
    }
  });

  // --- SECURE UPLOAD LOGIC ---
  const pickAndUploadDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
      });

      if (!result.canceled) {
        setUploading(true);
        
        // 1. Get the latest token from the vault
        const storedToken = await SecureStore.getItemAsync('userToken');
        
        if (!storedToken) {
          Alert.alert("Session Expired", "Please log in again.");
          setUploading(false);
          return;
        }

        const file = result.assets[0];
        const formData = new FormData();
        // @ts-ignore
        formData.append('file', {
          uri: file.uri,
          name: file.name,
          type: 'application/pdf',
        });

        // 2. Point to your Mac's IP (Make sure it's 192.168.1.126)
        const response = await fetch('http://YOUR_IP_ADDRESS:4000/upload', {
          method: 'POST',
          body: formData,
          headers: { 
            'Authorization': `Bearer ${storedToken}` 
          },
        });

        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
          setCurrentFile(file.name);
          Alert.alert("Success", "Document uploaded securely!");
        } else {
          // This captures the 401 Unauthorized from FastAPI
          Alert.alert("Upload Failed", data.detail || "Your session may have expired.");
        }
        setUploading(false);
      }
    } catch (err) {
      setUploading(false);
      console.error(err);
      Alert.alert("Network Error", "Could not connect to the Mac server.");
    }
  };

  const sendMessage = () => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { id: Date.now().toString(), text: text, sender: 'user' }]);
    sendMessageToApi({ variables: { text: text } });
    setText('');
  };

  const renderMessage = ({ item }: any) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
        <Text style={isUser ? styles.userText : styles.aiText}>{item.text}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>DocuMind AI</Text>
          <TouchableOpacity onPress={pickAndUploadDocument} disabled={uploading}>
            <View style={styles.uploadBtn}>
              <Ionicons name="cloud-upload-outline" size={20} color="#007AFF" />
              <Text style={styles.uploadBtnText}>{uploading ? "..." : "Upload"}</Text>
            </View>
          </TouchableOpacity>
        </View>
        <View style={styles.contextCard}>
          <Ionicons name="document-text" size={20} color="#007AFF" />
          <Text style={styles.fileName} numberOfLines={1}>{currentFile}</Text>
        </View>
      </View>

      <FlatList 
        data={messages} 
        renderItem={renderMessage} 
        contentContainerStyle={styles.listContent} 
        keyExtractor={(item) => item.id}
      />

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.inputRow}>
          <TextInput 
            style={styles.input} 
            value={text} 
            onChangeText={setText} 
            placeholder="Ask about the PDF..." 
          />
          <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
            <Ionicons name="send" size={24} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  header: { backgroundColor: '#fff', padding: 16, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: 'bold' },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E3F2FD', padding: 8, borderRadius: 8 },
  uploadBtnText: { color: '#007AFF', fontWeight: '600', marginLeft: 4 },
  contextCard: { flexDirection: 'row', alignItems: 'center', marginTop: 12, backgroundColor: '#F8F9FA', padding: 10, borderRadius: 8 },
  fileName: { marginLeft: 8, fontSize: 14, color: '#666', flex: 1 },
  listContent: { padding: 16 },
  bubble: { maxWidth: '80%', padding: 12, borderRadius: 16, marginBottom: 12 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#007AFF' },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#E5E5EA' },
  userText: { color: '#fff' },
  aiText: { color: '#000' },
  inputRow: { flexDirection: 'row', padding: 16, backgroundColor: '#fff', alignItems: 'center', paddingBottom: Platform.OS === 'ios' ? 30 : 16 },
  input: { flex: 1, backgroundColor: '#F0F0F0', borderRadius: 20, paddingHorizontal: 15, height: 40, marginRight: 10 },
  sendBtn: { padding: 4 }
});