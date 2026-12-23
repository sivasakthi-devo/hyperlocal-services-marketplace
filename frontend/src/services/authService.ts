import api from './api'

export interface SignupData {
  name: string
  email: string
  password: string
  role: 'CUSTOMER' | 'PROVIDER'
}

export interface LoginData {
  email: string
  password: string
}

export interface UserResponse {
  id: number
  name: string
  email: string
  role: string
}

export interface LoginResponse {
  token: string
  id: number
  userId?: number
  name: string
  email: string
  role: string
}

export const signup = async (data: SignupData) => {
  const response = await api.post('/auth/signup', data)

  return response.data
}

export const login = async (data: LoginData) => {
  const response = await api.post('/auth/login', data)

  return response.data
}