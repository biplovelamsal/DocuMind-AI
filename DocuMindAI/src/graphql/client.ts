import { ApolloClient, createHttpLink, InMemoryCache } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import * as SecureStore from 'expo-secure-store'; // Recommended for tokens

// 1. The standard link to your Mac
const httpLink = createHttpLink({
  uri: 'http://192.168.179:4000/graphql', 
});

// 2. The "Auth Interceptor"
const authLink = setContext(async (_, { headers }) => {
  // Pull the token from storage (make sure this matches how you save it at login)
  const token = await SecureStore.getItemAsync('userToken');
  
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    }
  }
});

// 3. The Combined Client
const client = new ApolloClient({
  // We chain them: Auth check first, then send the request
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
});

export default client;