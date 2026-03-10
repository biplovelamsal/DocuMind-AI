import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

// 1. THE CONNECTION
// We are pointing to where the Python server WILL be.
// Note: 'localhost' works for iOS Simulator. 
// For Android Emulator, use 'http://10.0.2.2:4000/graphql'
// For Physical Device, you will need your computer's LAN IP (e.g., 192.168.1.X)
const httpLink = new HttpLink({
  uri: 'http://192.168.1.199:4000/graphql', 
});

// 2. THE CLIENT
const client = new ApolloClient({
  link: httpLink,
  cache: new InMemoryCache(), // This saves data so the app feels fast
});

export default client;